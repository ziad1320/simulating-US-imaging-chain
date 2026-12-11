"""web/server.py - local server for the step-by-step simulator page.

It serves the built page (web/dist), the figures folder, and a small API that runs the
project scripts (src/scripts/0X_*.py) one at a time and streams their output to the
browser as Server-Sent Events. Only the Python standard library is used.

    python web/server.py            # then open http://localhost:8000
    python web/server.py --port 9000 --no-browser
"""
import argparse
import json
import mimetypes
import os
import queue
import subprocess
import sys
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPTS = os.path.join(ROOT, "src", "scripts")
FIG = os.path.join(ROOT, "figures")
DATA = os.path.join(ROOT, "data")
DIST = os.path.join(ROOT, "web", "dist")

STEP_SCRIPTS = {
    1: "01_probe_pulse.py",
    2: "02_phantoms.py",
    3: "03_simulate.py",
    4: "04_das.py",
    5: "05_nsi.py",
    6: "06_validate.py",
}
TARGETS = ("all", "point", "wires", "contrast")

_lock = threading.Lock()
_current = {"proc": None}


def build_args(step, q):
    """Turn the (whitelisted) query options into script arguments."""
    one = lambda k, d: (q.get(k) or [d])[0]
    if step == 3:
        args = []
        mode = one("mode", "quick")
        if mode == "quick":
            args.append("--quick")
        elif mode == "medium":
            args.append("--medium")
        elif mode != "full":
            raise ValueError("mode must be quick, medium or full")
        if one("noise", "1") in ("1", "true", "yes"):
            args.append("--noise")
        only = one("only", "all")
        if only not in TARGETS:
            raise ValueError("bad phantom")
        if only != "all":
            args += ["--only", only]
        return args
    if step in (4, 5):
        target = one("target", "all")
        if target not in TARGETS:
            raise ValueError("bad target")
        return [] if target == "all" else [target]
    return []


def figure_list():
    if not os.path.isdir(FIG):
        return []
    return [{"name": f, "mtime": int(os.path.getmtime(os.path.join(FIG, f)))}
            for f in sorted(os.listdir(FIG)) if f.lower().endswith(".png")]


def pymust_ok():
    try:
        import importlib.util
        return importlib.util.find_spec("pymust") is not None
    except Exception:
        return False


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *a):  # quieter console
        if "/api/" in (self.path or ""):
            sys.stderr.write("[web] " + (fmt % a) + "\n")

    # ------------------------------------------------------------------ helpers
    def _json(self, obj, code=200):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _file(self, path, no_cache=False):
        if not os.path.isfile(path):
            self.send_error(404)
            return
        ctype = mimetypes.guess_type(path)[0] or "application/octet-stream"
        with open(path, "rb") as f:
            body = f.read()
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store" if no_cache else "max-age=3600")
        self.end_headers()
        self.wfile.write(body)

    def _sse(self, event, data):
        msg = f"event: {event}\ndata: {json.dumps(data)}\n\n".encode()
        self.wfile.write(msg)
        self.wfile.flush()

    # ------------------------------------------------------------------ routes
    def do_GET(self):
        u = urlparse(self.path)
        path = unquote(u.path)
        q = parse_qs(u.query)

        if path == "/api/health":
            return self._json({"ok": True, "python": sys.version.split()[0], "pymust": pymust_ok(),
                               "busy": _lock.locked(), "figures": figure_list()})
        if path == "/api/figures":
            return self._json(figure_list())
        if path.startswith("/api/metrics/"):
            name = os.path.basename(path)
            if name in ("metrics_04.json", "metrics_05.json"):
                return self._file(os.path.join(DATA, name), no_cache=True)
            return self.send_error(404)
        if path == "/api/stop":
            p = _current["proc"]
            if p and p.poll() is None:
                p.terminate()
                return self._json({"stopped": True})
            return self._json({"stopped": False})
        if path == "/api/run":
            return self._run(q)

        if path.startswith("/figures/"):
            name = os.path.basename(path)
            return self._file(os.path.join(FIG, name), no_cache=True)

        # static page (single-page app)
        rel = path.lstrip("/") or "index.html"
        full = os.path.normpath(os.path.join(DIST, rel))
        if not full.startswith(DIST):
            return self.send_error(403)
        if os.path.isfile(full):
            return self._file(full)
        index = os.path.join(DIST, "index.html")
        if os.path.isfile(index):
            return self._file(index, no_cache=True)
        body = (b"web/dist not found. Build the page first: cd web && npm install && npm run build")
        self.send_response(500)
        self.send_header("Content-Type", "text/plain")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _run(self, q):
        try:
            step = int((q.get("step") or ["0"])[0])
            script = STEP_SCRIPTS[step]
            args = build_args(step, q)
        except (ValueError, KeyError) as e:
            return self._json({"error": f"bad request: {e}"}, 400)
        if not _lock.acquire(blocking=False):
            return self._json({"error": "another step is running"}, 409)
        try:
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Connection", "close")
            self.end_headers()
            cmd = [sys.executable, "-u", os.path.join(SCRIPTS, script)] + args
            env = dict(os.environ)
            src = os.path.join(ROOT, "src")
            env["PYTHONPATH"] = src + os.pathsep + env.get("PYTHONPATH", "")  # works without "pip install -e ."
            env["PYTHONWARNINGS"] = "ignore"
            env["MPLBACKEND"] = "Agg"
            t0 = time.time()
            self._sse("start", {"cmd": " ".join(["python", f"src/scripts/{script}"] + args), "t0": t0})
            proc = subprocess.Popen(cmd, cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                    text=True, bufsize=1)
            _current["proc"] = proc
            lines = queue.Queue()

            def reader():
                for line in proc.stdout:
                    lines.put(line.rstrip("\n"))
                lines.put(None)

            threading.Thread(target=reader, daemon=True).start()
            last = time.time()
            while True:
                try:
                    line = lines.get(timeout=10)
                except queue.Empty:
                    self.wfile.write(b": ping\n\n")
                    self.wfile.flush()
                    continue
                if line is None:
                    break
                self._sse("line", {"t": round(time.time() - t0, 3), "s": line})
                last = time.time()
            code = proc.wait()
            self._sse("end", {"code": code, "elapsed": round(time.time() - t0, 2), "figures": figure_list()})
        except (BrokenPipeError, ConnectionResetError):
            p = _current["proc"]
            if p and p.poll() is None:
                p.terminate()  # browser left: stop the job
        finally:
            _current["proc"] = None
            _lock.release()
            self.close_connection = True


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--no-browser", action="store_true")
    a = ap.parse_args()
    srv = ThreadingHTTPServer((a.host, a.port), Handler)
    srv.daemon_threads = True
    url = f"http://{'localhost' if a.host in ('127.0.0.1', '0.0.0.0') else a.host}:{a.port}"
    print(f"Ultrasound imaging chain simulator page: {url}   (Ctrl+C to stop)", flush=True)
    if not pymust_ok():
        print("Note: pymust is not installed in this Python; steps 1, 3, 4 and 6 need it (pip install -r requirements.txt).")
    if not a.no_browser:
        threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()

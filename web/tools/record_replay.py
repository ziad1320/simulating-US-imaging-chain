"""Record real runs of the scripts so the page can replay them without a Python backend
(for example when the built page is opened from a static host).

Each run is saved as web/public/replay/<key>.json  = {cmd, lines: [{t, s}], code, elapsed}.

    python web/tools/record_replay.py                 # record the default set (quick simulation)
    python web/tools/record_replay.py --mode medium   # record a 21-angle run instead
    python web/tools/record_replay.py --root /path/to/a/copy/of/the/repo

--root lets you record on a copy of the repository, so the figures in this repository
are not overwritten. The figures of the recorded run are copied to web/public/replay/figures.
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(REPO, "web", "public", "replay")


def run(root, script, args, key):
    cmd = [sys.executable, "-u", os.path.join(root, "src", "scripts", script)] + args
    env = dict(os.environ, PYTHONPATH=os.path.join(root, "src"), PYTHONWARNINGS="ignore", MPLBACKEND="Agg")
    print(f"== {key}: {' '.join(cmd[2:])}", flush=True)
    t0 = time.time()
    p = subprocess.Popen(cmd, cwd=root, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1)
    lines = []
    for line in p.stdout:
        lines.append({"t": round(time.time() - t0, 3), "s": line.rstrip("\n")})
        print("   " + line.rstrip("\n"), flush=True)
    code = p.wait()
    rec = {"cmd": " ".join(["python", f"src/scripts/{script}"] + args), "lines": lines, "code": code,
           "elapsed": round(time.time() - t0, 2)}
    with open(os.path.join(OUT, f"{key}.json"), "w") as f:
        json.dump(rec, f)
    if code != 0:
        sys.exit(f"{key} failed with code {code}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=REPO)
    ap.add_argument("--mode", default="quick", choices=("quick", "medium", "full"))
    a = ap.parse_args()
    root = os.path.abspath(a.root)
    os.makedirs(OUT, exist_ok=True)
    sim_args = ([f"--{a.mode}"] if a.mode != "full" else []) + ["--noise"]

    run(root, "01_probe_pulse.py", [], "step1")
    run(root, "02_phantoms.py", [], "step2")
    run(root, "03_simulate.py", sim_args, f"step3_{a.mode}_noise_all")
    for t in ("point", "wires", "contrast"):
        run(root, "04_das.py", [t], f"step4_{t}")
    for t in ("point", "wires", "contrast"):
        run(root, "05_nsi.py", [t], f"step5_{t}")
    run(root, "06_validate.py", [], "step6")

    figs = os.path.join(OUT, "figures")
    os.makedirs(figs, exist_ok=True)
    for f in os.listdir(os.path.join(root, "figures")):
        if f.endswith(".png"):
            shutil.copy2(os.path.join(root, "figures", f), figs)
    with open(os.path.join(OUT, "index.json"), "w") as f:
        json.dump({"mode": a.mode, "recorded": time.strftime("%Y-%m-%d %H:%M"),
                   "keys": sorted(k[:-5] for k in os.listdir(OUT) if k.endswith(".json") and k != "index.json")}, f)
    print("done ->", OUT)


if __name__ == "__main__":
    main()

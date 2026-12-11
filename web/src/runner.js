// Two ways to run a step:
//  - live:   the Python server runs the real script and streams its output (Server-Sent Events)
//  - replay: a recorded real run (web/public/replay/*.json) is played back, faster than real time

export function cmdFor(step, o = {}) {
  const base = {
    1: "01_probe_pulse.py", 2: "02_phantoms.py", 3: "03_simulate.py",
    4: "04_das.py", 5: "05_nsi.py", 6: "06_validate.py",
  }[step];
  const a = [];
  if (step === 3) {
    if (o.mode !== "full") a.push(`--${o.mode}`);
    if (o.noise) a.push("--noise");
    if (o.only && o.only !== "all") a.push("--only", o.only);
  }
  if ((step === 4 || step === 5) && o.target && o.target !== "all") a.push(o.target);
  return ["python", `src/scripts/${base}`, ...a].join(" ");
}

export function runLive(step, o, cb) {
  const q = new URLSearchParams({ step: String(step) });
  if (step === 3) {
    q.set("mode", o.mode);
    q.set("noise", o.noise ? "1" : "0");
    q.set("only", o.only);
  }
  if (step === 4 || step === 5) q.set("target", o.target);
  const es = new EventSource(`api/run?${q}`);
  let ended = false;
  es.addEventListener("start", (e) => cb.onStart?.(JSON.parse(e.data)));
  es.addEventListener("line", (e) => cb.onLine(JSON.parse(e.data)));
  es.addEventListener("end", (e) => {
    ended = true;
    es.close();
    cb.onEnd(JSON.parse(e.data));
  });
  es.onerror = () => {
    if (ended) return;
    es.close();
    cb.onError?.("Lost connection to the Python server (or another step is already running).");
  };
  return () => {
    es.close();
    fetch("api/stop").catch(() => {});
  };
}

export function replayKeys(step, o) {
  if (step === 3) return [`step3_${o.mode}_${o.noise ? "noise" : "nonoise"}_${o.only}`];
  if (step === 4 || step === 5) {
    const t = o.target === "all" ? ["point", "wires", "contrast"] : [o.target];
    return t.map((x) => `step${step}_${x}`);
  }
  return [`step${step}`];
}

export function replayAvailable(step, o, index) {
  if (!index) return false;
  return replayKeys(step, o).every((k) => index.keys.includes(k));
}

// target playback length (seconds) for a recorded run of `real` seconds
const playLength = (real) => Math.min(Math.max(real, 2.2), 9);

export function runReplay(step, o, cb) {
  let timers = [];
  let cancelled = false;
  (async () => {
    try {
      const recs = await Promise.all(
        replayKeys(step, o).map((k) => fetch(`replay/${k}.json`).then((r) => {
          if (!r.ok) throw new Error(k);
          return r.json();
        }))
      );
      if (cancelled) return;
      // join the recordings one after the other on one time axis
      let off = 0;
      const lines = [];
      let code = 0;
      for (const r of recs) {
        for (const l of r.lines) lines.push({ t: off + l.t, s: l.s });
        off += r.elapsed;
        code = code || r.code;
      }
      const f = playLength(off) / Math.max(off, 1e-6);
      cb.onStart?.({ cmd: cmdFor(step, o) });
      lines.forEach((l, i) => {
        timers.push(setTimeout(() => cb.onLine({ t: l.t, s: l.s }), 250 + l.t * f * 1000 + i * 8));
      });
      timers.push(setTimeout(() => cb.onEnd({ code, elapsed: off, replay: true }),
        400 + off * f * 1000 + lines.length * 8));
    } catch (e) {
      cb.onError?.(`No recorded run for this option (${e.message}). Start the Python server for live runs.`);
    }
  })();
  return () => {
    cancelled = true;
    timers.forEach(clearTimeout);
  };
}

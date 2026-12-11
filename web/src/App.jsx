import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_OPTIONS, STEPS } from "./steps.js";
import { cmdFor, replayAvailable, runLive, runReplay } from "./runner.js";
import StepSection from "./components/StepSection.jsx";
import Hero from "./components/Hero.jsx";

// in replay mode, step 3 starts on the simulation size that was recorded
const optsFor = (mode, idx) =>
  mode === "replay" && idx?.mode ? { ...DEFAULT_OPTIONS, 3: { ...DEFAULT_OPTIONS[3], mode: idx.mode } } : DEFAULT_OPTIONS;

const blank = () => ({ status: "idle", lines: [], cmd: "", elapsed: null, error: null, ran: null, figV: 0 });

export default function App() {
  const [mode, setMode] = useState(null); // "live" | "replay" | "none"
  const [health, setHealth] = useState(null);
  const [replayIndex, setReplayIndex] = useState(null);
  const [states, setStates] = useState(() => Object.fromEntries(STEPS.map((s) => [s.id, blank()])));
  const [opts, setOpts] = useState(DEFAULT_OPTIONS);
  const [runningAll, setRunningAll] = useState(false);
  const cancelRef = useRef(null);
  const abortAll = useRef(false);

  // ---------------------------------------------------------------- detect live server / replay data
  useEffect(() => {
    (async () => {
      let idx = null;
      try {
        const r = await fetch("replay/index.json");
        if (r.ok) idx = await r.json();
      } catch { /* none */ }
      setReplayIndex(idx);
      try {
        const r = await fetch("api/health", { cache: "no-store" });
        if (r.ok) {
          const h = await r.json();
          setHealth(h);
          setMode("live");
          return;
        }
      } catch { /* no server */ }
      if (idx) setOpts(optsFor("replay", idx));
      setMode(idx ? "replay" : "none");
    })();
  }, []);

  const patch = (id, p) => setStates((s) => ({ ...s, [id]: { ...s[id], ...(typeof p === "function" ? p(s[id]) : p) } }));

  const busy = Object.values(states).some((s) => s.status === "running");
  const canRun = (id) => !busy && mode !== "none" && mode !== null && (id === 1 || states[id - 1].status === "done");

  const runStep = useCallback(
    (id) =>
      new Promise((resolve) => {
        const o = opts[id];
        // re-running a step makes the later steps out of date
        setStates((s) => {
          const n = { ...s };
          for (let k = id + 1; k <= 6; k++) n[k] = blank();
          n[id] = { ...blank(), status: "running", cmd: cmdFor(id, o), ran: o, figV: s[id].figV };
          return n;
        });
        const runner = mode === "live" ? runLive : runReplay;
        cancelRef.current = runner(id, o, {
          onStart: (e) => e?.cmd && patch(id, { cmd: e.cmd }),
          onLine: (l) => patch(id, (st) => ({ lines: [...st.lines, l.s] })),
          onEnd: (e) => {
            cancelRef.current = null;
            const ok = e.code === 0;
            patch(id, (st) => ({
              status: ok ? "done" : "error",
              elapsed: e.elapsed,
              figV: Date.now(),
              error: ok ? null : `The script stopped with exit code ${e.code}. Last output:\n${st.lines.slice(-8).join("\n")}`,
            }));
            resolve(ok);
          },
          onError: (msg) => {
            cancelRef.current = null;
            patch(id, { status: "error", error: msg });
            resolve(false);
          },
        });
      }),
    [opts, mode]
  );

  const stop = () => {
    abortAll.current = true;
    if (cancelRef.current) cancelRef.current();
    cancelRef.current = null;
    setStates((s) => {
      const n = { ...s };
      for (const k of Object.keys(n)) if (n[k].status === "running") n[k] = { ...n[k], status: "error", error: "Stopped by the user." };
      return n;
    });
    setRunningAll(false);
  };

  const runAll = async () => {
    abortAll.current = false;
    setRunningAll(true);
    for (const s of STEPS) {
      if (abortAll.current) break;
      document.getElementById(`step-${s.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      const ok = await runStep(s.id);
      if (!ok) break;
      await new Promise((r) => setTimeout(r, 700));
    }
    setRunningAll(false);
  };

  const figUrl = (id) => (name) =>
    mode === "replay" ? `replay/figures/${name}` : `figures/${name}?v=${states[id].figV}`;

  const replayOk = (id, o) => mode !== "replay" || replayAvailable(id, o, replayIndex);

  return (
    <div className="app">
      <div className="speckle-bg" aria-hidden="true" />
      <Hero
        mode={mode}
        setMode={(m) => {
          if (busy) return;
          setMode(m);
          setOpts(optsFor(m, replayIndex));
          setStates(Object.fromEntries(STEPS.map((s) => [s.id, blank()])));
        }}
        health={health}
        replayIndex={replayIndex}
        states={states}
        busy={busy}
        runningAll={runningAll}
        onRunAll={runAll}
        onStop={stop}
        allowRunAll={!busy && mode && mode !== "none" && STEPS.every((s) => replayOk(s.id, opts[s.id]))}
      />
      <main>
        {STEPS.map((s) => (
          <StepSection
            key={s.id}
            step={s}
            state={states[s.id]}
            opts={opts[s.id]}
            setOpt={(k, v) => setOpts((o) => ({ ...o, [s.id]: { ...o[s.id], [k]: v } }))}
            canRun={canRun(s.id) && replayOk(s.id, opts[s.id])}
            locked={s.id > 1 && states[s.id - 1].status !== "done"}
            busy={busy}
            mode={mode}
            choiceOk={(k, v) => replayOk(s.id, { ...opts[s.id], [k]: v })}
            onRun={() => runStep(s.id)}
            onStop={stop}
            figUrl={figUrl(s.id)}
          />
        ))}
      </main>
      <footer>
        <div>
          Plane-Wave Ultrasound Imaging Chain Simulation · MUST / pymust · own DAS beamformer · NSI after Agarwal et al., IEEE TUFFC 66(1), 2019
        </div>
        <div className="muted small">
          Team: Ziad Ramadan Mohamed · Anas Mohamed Abdalaziz · Sherif Mohamed Mahmoud · Mostafa Ashraf Mostafa · Mazen Atef Awad
        </div>
      </footer>
    </div>
  );
}

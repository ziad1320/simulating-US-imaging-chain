import React, { useEffect, useMemo, useRef } from "react";
import Loader from "./Loader.jsx";
import FigurePanel from "./FigurePanel.jsx";
import { cmdFor } from "../runner.js";
import { parseJsonBlocks, parseStep1, parseStep2, parseStep3, parseStep6 } from "../parsers.js";
import Step1Viz from "../viz/Step1Viz.jsx";
import Step2Viz from "../viz/Step2Viz.jsx";
import Step3Viz, { Step3Side, step3Progress } from "../viz/Step3Viz.jsx";
import Step4Viz from "../viz/Step4Viz.jsx";
import Step5Viz from "../viz/Step5Viz.jsx";
import Step6Viz, { Step6Side } from "../viz/Step6Viz.jsx";

const PARSE = { 1: parseStep1, 2: parseStep2, 3: parseStep3, 4: parseJsonBlocks, 5: parseJsonBlocks, 6: parseStep6 };
const VIZ = { 1: Step1Viz, 2: Step2Viz, 3: Step3Viz, 4: Step4Viz, 5: Step5Viz, 6: Step6Viz };
// steps whose results can be drawn while they are still running
const LIVE_VIZ = new Set([3, 6]);

function loaderInfo(step, data, state, opts) {
  if (step.id === 3) return step3Progress(data, state.ran || opts);
  const last = [...state.lines].reverse().find((l) => l.trim());
  if (step.id === 4 || step.id === 5) {
    const done = Object.keys(data).map((k) => k.replace("NSI ", "").toLowerCase());
    const tgt = (state.ran || opts).target;
    const list = tgt === "all" ? ["point", "wires", "contrast"] : [tgt];
    const next = list.find((t) => !done.includes(t) && !(t === "wires" && done.includes("pair")));
    const n = list.filter((t) => done.includes(t) || (t === "wires" && done.includes("pair"))).length;
    return { progress: n / list.length, detail: next ? `beamforming the ${next} phantom` : "writing metrics", angle: 0 };
  }
  if (step.id === 6) {
    const g = data.groups.at(-1);
    return { detail: g ? `${g.id} ${g.title}` : last || "", angle: 0, progress: null };
  }
  return { detail: last || "", angle: 0, progress: null };
}

export default function StepSection({ step, state, opts, setOpt, canRun, locked, busy, mode, choiceOk, onRun, onStop, figUrl }) {
  const data = useMemo(() => PARSE[step.id](state.lines), [state.lines, step.id]);
  const running = state.status === "running";
  const done = state.status === "done";
  const showViz = done || (running && LIVE_VIZ.has(step.id) && state.lines.length > 0);
  const Viz = VIZ[step.id];
  const figs = step.figures(state.ran || opts) || [];
  const info = running ? loaderInfo(step, data, state, opts) : null;
  const resultsRef = useRef(null);

  useEffect(() => {
    if (done && resultsRef.current) {
      const r = resultsRef.current.getBoundingClientRect();
      if (r.top > window.innerHeight * 0.85) resultsRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [done]);

  const side =
    step.id === 3 ? <Step3Side data={data} /> :
    step.id === 6 ? (done ? <Step6Side data={data} /> : null) :
    <FigurePanel names={figs} ready={done} running={running} urlFor={figUrl} />;

  return (
    <section id={`step-${step.id}`} className={`step ${state.status} ${locked ? "locked" : ""}`}>
      <div className="step-rail">
        <div className="step-num mono">{String(step.id).padStart(2, "0")}</div>
        <div className="rail-line" />
      </div>
      <div className="step-body">
        <div className="step-head">
          <div>
            <h2>{step.title}</h2>
            <div className="step-sub">
              <span className="chip tool mono">{step.tool}</span>
              <StatusChip state={state} locked={locked} />
            </div>
          </div>
        </div>

        <div className={`step-grid ${side ? "" : "single"}`}>
          <div className="step-main">
            <p className="intro">{step.intro}</p>
            <div className="eqs">{step.eq.map((e) => <div key={e} className="eq mono">{e}</div>)}</div>

            {step.options.map((op) => (
              <div key={op.key} className="optgroup">
                <div className="optlabel">{op.label}</div>
                <div className="opts">
                  {op.choices.map((c) => {
                    const ok = choiceOk(op.key, c.value);
                    return (
                      <button key={String(c.value)} className={`opt ${opts[op.key] === c.value ? "on" : ""}`}
                        disabled={busy || !ok} onClick={() => setOpt(op.key, c.value)}
                        title={ok ? c.hint || "" : "Not in the recorded run. Start python web/server.py to run it live."}>
                        <span>{c.label}</span>
                        {c.hint && <small>{c.hint}</small>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="runrow">
              {running ? (
                <button className="btn danger" onClick={onStop}>■ Stop</button>
              ) : (
                <button className="btn primary" disabled={!canRun} onClick={onRun}>
                  {done || state.status === "error" ? "↻ Run again" : `▶ Run step ${step.id}`}
                </button>
              )}
              <code className="cmd mono">$ {state.cmd || cmdFor(step.id, opts)}</code>
            </div>
            {locked && !running && <div className="small muted lockmsg">🔒 Run step {step.id - 1} first — this step needs its output.</div>}

            <div className="results" ref={resultsRef}>
              {running && (
                <Loader verb={step.verb} detail={info?.detail} angle={info?.angle || 0} progress={info?.progress ?? null} />
              )}
              {state.status === "error" && <pre className="errbox">{state.error}</pre>}
              {showViz && (
                <div className="viz">
                  <Viz data={data} />
                </div>
              )}
              {done && (
                <div className="donebar reveal">
                  <span className="chip ok">✓ finished</span>
                  {state.elapsed != null && <span className="mono small muted">{mode === "replay" ? "recorded run took" : "took"} {Number(state.elapsed).toFixed(1)} s</span>}
                </div>
              )}
              {state.lines.length > 0 && (
                <details className="console">
                  <summary className="small">Console output ({state.lines.length} lines)</summary>
                  <pre className="mono">{state.lines.join("\n")}</pre>
                </details>
              )}
            </div>
          </div>
          {side && <aside className="step-side">{side}</aside>}
        </div>
      </div>
    </section>
  );
}

function StatusChip({ state, locked }) {
  const s = state.status;
  if (s === "running") return <span className="chip run">● running</span>;
  if (s === "done") return <span className="chip ok">✓ done</span>;
  if (s === "error") return <span className="chip bad">✕ error</span>;
  if (locked) return <span className="chip">locked</span>;
  return <span className="chip">ready</span>;
}

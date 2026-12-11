import React from "react";
import { STEPS } from "../steps.js";

function ModeBadge({ mode, setMode, health, replayIndex, busy }) {
  if (mode === null) return <span className="chip">connecting…</span>;
  return (
    <div className="modes">
      <button className={`mode ${mode === "live" ? "on" : ""}`} disabled={!health || busy} onClick={() => setMode("live")}
        title={health ? `Python ${health.python} · pymust ${health.pymust ? "found" : "missing"}` : "Start the server: python web/server.py"}>
        <span className="dot live" /> Live Python
      </button>
      <button className={`mode ${mode === "replay" ? "on" : ""}`} disabled={!replayIndex || busy} onClick={() => setMode("replay")}
        title={replayIndex ? `Recorded real run (${replayIndex.mode}), ${replayIndex.recorded}` : "No recording found"}>
        <span className="dot rec" /> Recorded replay
      </button>
    </div>
  );
}

export default function Hero({ mode, setMode, health, replayIndex, states, busy, runningAll, onRunAll, onStop, allowRunAll }) {
  const done = STEPS.filter((s) => states[s.id].status === "done").length;
  return (
    <>
      <header className="hero">
        <div className="hero-text">
          <div className="eyebrow mono">MEDICAL IMAGING · ULTRASOUND · FINAL PROJECT</div>
          <h1>
            Plane-wave ultrasound <span className="accent">imaging chain</span>
          </h1>
          <p className="lead">
            From a piezo element to a measured B-mode image, one step at a time. Each step below runs the real project script,
            then shows what it produced. Steps run in order, because each one needs the files made by the step before it.
          </p>
          <ModeBadge mode={mode} setMode={setMode} health={health} replayIndex={replayIndex} busy={busy} />
          {mode === "live" && health && !health.pymust && (
            <div className="note warn-note small">pymust is not installed in the server's Python. Run <code>pip install -r requirements.txt</code> and restart the server.</div>
          )}
          {mode === "replay" && (
            <div className="note small">
              Replay mode plays back a real recorded run ({replayIndex?.mode} simulation), faster than real time. Start <code>python web/server.py</code> to run the scripts live with any option.
            </div>
          )}
          {mode === "none" && (
            <div className="note warn-note small">No Python server and no recording found. Start the page with <code>python web/server.py</code>.</div>
          )}
        </div>
        <div className="hero-art" aria-hidden="true">
          <HeroScan />
        </div>
      </header>

      <nav className="chainbar">
        <div className="chain">
          {STEPS.map((s, i) => {
            const st = states[s.id].status;
            return (
              <React.Fragment key={s.id}>
                {i > 0 && <span className={`link ${states[s.id - 1].status === "done" ? "lit" : ""}`} />}
                <a href={`#step-${s.id}`} className={`node ${st}`}>
                  <span className="node-n mono">{String(s.id).padStart(2, "0")}</span>
                  <span className="node-t">{s.short}</span>
                </a>
              </React.Fragment>
            );
          })}
        </div>
        <div className="chain-actions">
          <span className="mono small muted">{done}/6</span>
          {busy ? (
            <button className="btn danger" onClick={onStop}>■ Stop</button>
          ) : (
            <button className="btn primary" onClick={onRunAll} disabled={!allowRunAll}>
              ▶ Run all steps
            </button>
          )}
        </div>
      </nav>
    </>
  );
}

// speckle columns, generated once
const HS = (() => {
  let s = 3;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return Array.from({ length: 48 }, (_, i) =>
    Array.from({ length: 26 }, (_, j) => {
      const x = 32 + i * 5, y = 42 + j * 8 + rnd() * 4;
      const inCyst = (x - 110) ** 2 + (y - 120) ** 2 < 900;
      const bright = (x - 200) ** 2 + (y - 190) ** 2 < 900;
      const a = inCyst ? 0.04 : bright ? 0.55 + rnd() * 0.45 : 0.08 + rnd() * 0.45;
      return { x, y, h: 2 + rnd() * 3, a };
    }));
})();

const HeroScan = React.memo(function HeroScan() {
  return (
    <svg viewBox="0 0 300 260" className="heroscan">
      <defs>
        <clipPath id="hs"><rect x="30" y="40" width="240" height="210" rx="6" /></clipPath>
        <linearGradient id="sweep" x1="0" x2="1">
          <stop offset="0" stopColor="var(--accent)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--accent)" stopOpacity=".35" />
        </linearGradient>
      </defs>
      <rect x="30" y="40" width="240" height="210" rx="6" className="hs-bg" />
      <g clipPath="url(#hs)">
        {HS.map((col, i) => (
          <g key={i} className="hs-line" style={{ animationDelay: `${i * 0.06}s` }}>
            {col.map((r, j) => <rect key={j} x={r.x} y={r.y} width="4.2" height={r.h} fill="#d8e6ee" opacity={r.a} />)}
          </g>
        ))}
        <rect className="hs-sweep" x="0" y="40" width="40" height="210" fill="url(#sweep)" />
      </g>
      <rect x="70" y="12" width="160" height="24" rx="8" className="loader-probe" />
      {Array.from({ length: 32 }, (_, i) => <rect key={i} x={76 + i * 4.7} y="34" width="3.4" height="6" className="loader-el" style={{ animationDelay: `${i * 0.02}s` }} />)}
    </svg>
  );
});

import React from "react";
import { CountUp, fmt } from "./common.jsx";

function RangeBar({ c }) {
  // value inside the accepted range [lo, hi]
  const span = c.hi - c.lo || 1;
  const pad = span * 0.25;
  const lo = c.lo - pad, hi = c.hi + pad;
  const X = (v) => ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * 100;
  return (
    <div className="rangebar" title={`expected ${c.lo} .. ${c.hi}`}>
      <div className="rb-ok" style={{ left: `${X(c.lo)}%`, width: `${X(c.hi) - X(c.lo)}%` }} />
      <div className={`rb-dot ${c.status}`} style={{ left: `${X(c.value)}%` }} />
    </div>
  );
}

export default function Step6Viz({ data }) {
  const groups = data?.groups || [];
  return (
    <div className="tests">
      {groups.map((g, gi) => {
        const pass = g.checks.filter((c) => c.status === "PASS").length;
        const counted = g.checks.filter((c) => c.status !== "SKIP").length;
        return (
          <div key={g.id} className="tgroup reveal" style={{ animationDelay: `${gi * 0.05}s` }}>
            <div className="tgroup-head">
              <span className="tid mono">{g.id}</span>
              <b>{g.title}</b>
              <span className={`chip ${pass === counted ? "ok" : "bad"}`}>{pass}/{counted}</span>
            </div>
            {g.checks.map((c, i) => (
              <div key={i} className={`tcheck ${c.status}`}>
                <span className={`tstat ${c.status}`}>{c.status === "PASS" ? "✓" : c.status === "FAIL" ? "✕" : "–"}</span>
                <span className="tname">{c.name}</span>
                {c.value !== undefined ? (
                  <>
                    <RangeBar c={c} />
                    <span className="mono small tval">{fmt(c.value, 3)} {c.unit}</span>
                  </>
                ) : (
                  <span className="mono small muted tinfo">{c.info}</span>
                )}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

export function Step6Side({ data }) {
  const groups = data?.groups || [];
  const all = groups.flatMap((g) => g.checks).filter((c) => c.status !== "SKIP");
  const passed = data?.total?.passed ?? all.filter((c) => c.status === "PASS").length;
  const of = data?.total?.of ?? all.length;
  if (!of) return null;
  const R = 70, L = 2 * Math.PI * R, k = passed / of;
  return (
    <div className="figs">
      <div className="figs-head"><span className="tag">Score</span><span className="muted small">06_validate.py</span></div>
      <div className="score reveal">
        <svg viewBox="0 0 180 180">
          <circle cx="90" cy="90" r={R} className="ring-bg" />
          <circle cx="90" cy="90" r={R} className={`ring ${k === 1 ? "ok" : "bad"}`} strokeDasharray={`${L * k} ${L}`} transform="rotate(-90 90 90)" />
          <text x="90" y="92" textAnchor="middle" className="score-num"><CountUp value={passed} as="tspan" /></text>
          <text x="90" y="114" textAnchor="middle" className="tick">of {of} passed</text>
        </svg>
        <div className="score-groups">
          {groups.map((g) => {
            const c = g.checks.filter((x) => x.status !== "SKIP");
            const p = c.filter((x) => x.status === "PASS").length;
            return (
              <div key={g.id} className="sg">
                <span className="mono">{g.id}</span>
                <div className="sg-bar"><div style={{ width: `${c.length ? (p / c.length) * 100 : 0}%` }} className={p === c.length ? "ok" : "bad"} /></div>
                <span className="mono small">{p}/{c.length}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

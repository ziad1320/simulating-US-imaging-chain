import React from "react";
import { CountUp, Panel, fmt } from "./common.jsx";

const FS = 80e6, C = 1540;
const linspace = (a, b, n) => (n === 1 ? [0] : Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1)));

// what the chosen options will simulate (used for the progress bar while running)
export function plannedJobs(o) {
  const all = [
    { name: "point", scat: 1, n: 1 },
    { name: "wires", scat: 4485, n: 1 },
    { name: "contrast", scat: o.mode === "full" ? 36000 : 18000, n: o.mode === "quick" ? 5 : 21 },
  ];
  return all.filter((j) => o.only === "all" || o.only === j.name);
}

export function step3Progress(parsed, o) {
  const jobs = plannedJobs(o);
  const total = jobs.reduce((s, j) => s + j.scat * j.n, 0);
  let done = 0, angle = 0, detail = "";
  for (const p of parsed.phantoms) {
    const j = jobs.find((x) => x.name === p.name);
    if (!j) continue;
    done += p.angles.length * j.scat;
    const next = linspace(-20, 20, p.nAngles)[Math.min(p.angles.length, p.nAngles - 1)];
    angle = next;
    detail = `${p.name}: angle ${Math.min(p.angles.length + 1, p.nAngles)}/${p.nAngles} (${next > 0 ? "+" : ""}${next.toFixed(0)}°) · ${p.scatterers.toLocaleString()} scatterers`;
  }
  return { progress: total ? done / total : 0, angle, detail };
}

function Fan({ p }) {
  const angs = linspace(-20, 20, p.nAngles);
  const W = 240, H = 130, ox = W / 2, oy = 16, L = 104;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="fan">
      <rect x={ox - 46} y="4" width="92" height="12" rx="4" className="probe-body" />
      {angs.map((a, i) => {
        const done = p.angles.find((x) => x.i === i + 1);
        const r = (a * Math.PI) / 180;
        const x2 = ox + Math.sin(r) * L, y2 = oy + Math.cos(r) * L;
        return (
          <g key={i} className={done ? "ray done" : "ray"}>
            <line x1={ox} y1={oy} x2={x2} y2={y2} />
          </g>
        );
      })}
    </svg>
  );
}

export default function Step3Viz({ data }) {
  const ph = data?.phantoms || [];
  return (
    <>
      <div className="simgrid">
        {ph.map((p, i) => {
          const sec = p.angles.reduce((s, a) => s + a.sec, 0);
          const done = p.angles.length === p.nAngles;
          return (
            <div key={p.name} className="simcard reveal" style={{ animationDelay: `${i * 0.1}s` }}>
              <div className="simcard-head">
                <b>{p.name}</b>
                <span className={`chip ${done ? "ok" : "run"}`}>{done ? "done" : "firing"}</span>
              </div>
              <Fan p={p} />
              {p.nAngles > 1 && (
                <div className="anglist mono">
                  {p.angles.map((a) => <span key={a.i}>{a.deg > 0 ? "+" : ""}{a.deg.toFixed(0)}° {a.sec.toFixed(0)}s</span>)}
                </div>
              )}
              <div className="simcard-foot mono small">
                <span><CountUp value={p.scatterers} /> scat.</span>
                <span>{p.angles.length}/{p.nAngles} angles</span>
                <span>{fmt(sec, 1)} s</span>
              </div>
            </div>
          );
        })}
      </div>
      {ph.length > 0 && (
        <Panel title="Echo record" sub="time samples → depth (z = c·t/2)" delay={0.2}>
          <div className="echo-rows">
            {ph.filter((p) => p.angles.length).map((p) => {
              const nt = p.angles[0].nt;
              const us = (nt / FS) * 1e6;
              const zmax = ((nt / FS) * C) / 2 * 1e3;
              return (
                <div key={p.name} className="echo-row">
                  <span className="mono">{p.name}</span>
                  <div className="echo-bar"><div style={{ width: `${Math.min(100, (zmax / 60) * 100)}%` }} /></div>
                  <span className="mono small">{nt.toLocaleString()} samples · {us.toFixed(1)} µs · {zmax.toFixed(0)} mm</span>
                </div>
              );
            })}
          </div>
        </Panel>
      )}
    </>
  );
}

// right column: the saved RF tensors
export function Step3Side({ data }) {
  const files = data?.files || [];
  if (!files.length)
    return (
      <div className="figs">
        <div className="figs-head"><span className="tag">Saved RF data</span><span className="muted small">no figures in this step</span></div>
        <div className="fig-ghost"><div className="ghost-icon cube-icon" /><div><b>rf[angle, time, channel]</b><div className="mono muted small">data/*.npz appear here as they are saved</div></div></div>
      </div>
    );
  const max = Math.max(...files.map((f) => f.mb));
  return (
    <div className="figs">
      <div className="figs-head"><span className="tag">Saved RF data</span><span className="muted small">data/*.npz · rf[angle, time, channel]</span></div>
      {files.map((f, i) => {
        const noise = f.name.match(/snr(\d+)/);
        return (
          <div key={f.name + i} className="tensor reveal" style={{ animationDelay: `${i * 0.08}s` }}>
            <div className="cube" style={{ "--n": Math.min(f.shape[0], 8) }}>
              {Array.from({ length: Math.min(f.shape[0], 8) }, (_, k) => <span key={k} style={{ "--k": k }} />)}
            </div>
            <div className="tensor-meta">
              <div><b className="mono">{f.name}.npz</b> {noise && <span className="chip warn">SNR {noise[1]} dB</span>}</div>
              <div className="mono small muted">{f.shape[0]} × {f.shape[1].toLocaleString()} × {f.shape[2]}</div>
              <div className="mbbar"><div style={{ width: `${(f.mb / max) * 100}%` }} /><span className="mono small">{f.mb} MB</span></div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

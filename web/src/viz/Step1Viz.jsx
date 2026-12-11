import React from "react";
import { Panel, Stat, fmt } from "./common.jsx";

const N_EL = 128, PITCH = 0.3048, N_SUB = 32;

function ArrayViz() {
  const W = 600, P = 20, w = (W - 2 * P) / N_EL;
  const L = (N_EL - 1) * PITCH;
  return (
    <svg viewBox={`0 0 ${W} 120`} className="arrayviz">
      <text x={P} y="14" className="tick">x = −{(L / 2).toFixed(2)} mm</text>
      <text x={W - P} y="14" className="tick" textAnchor="end">+{(L / 2).toFixed(2)} mm</text>
      <rect x={P - 4} y="22" width={W - 2 * P + 8} height="40" rx="6" className="probe-body" />
      {Array.from({ length: N_EL }, (_, i) => (
        <rect key={i} x={P + i * w + 0.5} y="30" width={w - 1} height="24" className="el pop" style={{ animationDelay: `${i * 0.006}s` }} />
      ))}
      <g className="subap">
        <rect x={P} y="26" width={N_SUB * w} height="32" rx="3" className="subap-box" />
        <line x1={P + (N_SUB * w) / 2} x2={P + (N_SUB * w) / 2} y1="58" y2="104" className="scanline-ray" />
        <text x={P + (N_SUB * w) / 2} y="116" className="marker-label" textAnchor="middle">scan line</text>
      </g>
      <text x={W / 2} y="80" className="tick" textAnchor="middle">
        {N_EL} elements · pitch {PITCH} mm · window {N_SUB} elements = {(N_SUB * PITCH).toFixed(2)} mm
      </text>
    </svg>
  );
}

function PulseViz({ d }) {
  const W = 300, H = 140, P = 26;
  const sigma = (d.sigmaNs || 93.7) * 1e-3; // µs
  const f0 = 5;
  const pts = [];
  for (let i = 0; i <= 300; i++) {
    const t = -0.45 + (0.9 * i) / 300;
    const s = Math.exp(-(t * t) / (2 * sigma * sigma)) * Math.cos(2 * Math.PI * f0 * t);
    pts.push(`${P + ((t + 0.45) / 0.9) * (W - 2 * P)},${H / 2 - s * (H / 2 - 18)}`);
  }
  // spectrum (dB) of the Eq. 5 pulse and the two −6 dB bands
  const bw = (d.eqHi ?? 7) - (d.eqLo ?? 3);
  const sf = bw / 2 / Math.sqrt(2 * Math.log(2));
  const fx = (f) => P + (f / 10) * (W - 2 * P);
  const dy = (db) => 18 + (-db / 40) * (H - 50);
  const sp = [];
  for (let i = 0; i <= 200; i++) {
    const f = (10 * i) / 200;
    const db = Math.max(-40, 20 * Math.log10(Math.exp(-((f - f0) ** 2) / (2 * sf * sf))));
    sp.push(`${fx(f)},${dy(db)}`);
  }
  return (
    <div className="two">
      <svg viewBox={`0 0 ${W} ${H}`} className="plot">
        <line x1={P} x2={W - P} y1={H / 2} y2={H / 2} className="axis faint" />
        <polyline points={pts.join(" ")} className="trace draw" />
        <text x={P} y="12" className="tick">Eq. 5 pulse, σ = {fmt(d.sigmaNs, 1)} ns</text>
        <text x={W - P} y={H - 4} className="tick" textAnchor="end">t ∈ ±0.45 µs</text>
      </svg>
      <svg viewBox={`0 0 ${W} ${H}`} className="plot">
        <line x1={P} x2={W - P} y1={dy(-6)} y2={dy(-6)} className="axis dashed" />
        <text x={W - P} y={dy(-6) - 3} className="tick" textAnchor="end">−6 dB</text>
        <polyline points={sp.join(" ")} className="trace draw" />
        {d.eqLo != null && (
          <g className="pop" style={{ animationDelay: ".4s" }}>
            <rect x={fx(d.eqLo)} y={H - 28} width={fx(d.eqHi) - fx(d.eqLo)} height="7" rx="3" className="band a" />
            <text x={fx(d.eqHi) + 4} y={H - 21} className="tick">Eq. 5 {d.eqLo}–{d.eqHi}</text>
          </g>
        )}
        {d.simLo != null && (
          <g className="pop" style={{ animationDelay: ".7s" }}>
            <rect x={fx(d.simLo)} y={H - 18} width={fx(d.simHi) - fx(d.simLo)} height="7" rx="3" className="band b" />
            <text x={fx(d.simHi) + 4} y={H - 11} className="tick">MUST {d.simLo}–{d.simHi}</text>
            <line x1={fx(d.simPeak)} x2={fx(d.simPeak)} y1="16" y2={H - 11} className="peakline" />
            <text x={fx(d.simPeak)} y="12" className="tick warn" textAnchor="middle">peak {d.simPeak} MHz</text>
          </g>
        )}
        {[0, 2, 4, 6, 8, 10].map((f) => (
          <text key={f} x={fx(f)} y={H - 1} className="tick faint" textAnchor="middle">{f}</text>
        ))}
      </svg>
    </div>
  );
}

export default function Step1Viz({ data }) {
  const d = data || {};
  return (
    <>
      <Panel title="The transducer" sub="each scan line uses its own 32-element window">
        <ArrayViz />
      </Panel>
      <Panel title="Pulse in time and frequency" sub="design (Eq. 5) vs what MUST simulates" delay={0.15}>
        <PulseViz d={d} />
      </Panel>
      <div className="stats reveal" style={{ animationDelay: ".3s" }}>
        <Stat label="Pulse width σ" value={d.sigmaNs} unit="ns" decimals={1} />
        <Stat label="Eq. 5 band (−6 dB)" value={d.eqLo != null ? `${fmt(d.eqLo)}–${fmt(d.eqHi)}` : null} unit="MHz" />
        <Stat label="Simulated band" value={d.simLo != null ? `${fmt(d.simLo)}–${fmt(d.simHi)}` : null} unit="MHz" />
        <Stat label="Simulated peak" value={d.simPeak} unit="MHz" tone="warn" note="element response shifts it below 5 MHz" />
        <Stat label="Fractional BW" value={d.simFrac} unit="%" decimals={0} />
      </div>
    </>
  );
}

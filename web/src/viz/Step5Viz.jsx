import React from "react";
import { Panel, Stat, fmt, sgn } from "./common.jsx";
import { SnrGauge } from "./Step4Viz.jsx";

const NSI_C = 0.03, N = 32;

function Weights() {
  const zm = Array.from({ length: N }, (_, i) => (i < N / 2 ? 1 : -1));
  const dc1 = zm.map((v) => v + NSI_C);
  const dc2 = [...dc1].reverse();
  const sets = [["ZM", zm, "zero-mean → null straight ahead"], ["DC1 = ZM + c", dc1, ""], ["DC2 = DC1 mirrored", dc2, ""]];
  const W = 190, H = 70, y0 = H / 2, k = (H / 2 - 8);
  return (
    <div className="weights">
      {sets.map(([name, w, note], j) => (
        <div key={name} className="wset reveal" style={{ animationDelay: `${j * 0.15}s` }}>
          <svg viewBox={`0 0 ${W} ${H}`}>
            <line x1="4" x2={W - 4} y1={y0} y2={y0} className="axis faint" />
            {w.map((v, i) => {
              const x = 8 + i * ((W - 16) / (N - 1));
              return <g key={i}><line x1={x} x2={x} y1={y0} y2={y0 - v * k} className={v > 0 ? "stem pos" : "stem neg"} /><circle cx={x} cy={y0 - v * k} r="1.8" className={v > 0 ? "stem-dot pos" : "stem-dot neg"} /></g>;
            })}
          </svg>
          <div className="mono small">{name}</div>
          {note && <div className="small muted">{note}</div>}
        </div>
      ))}
      <div className="small muted wnote">32 receive elements · c = {NSI_C} (the DC offset is small: weights become 1.03 / −0.97)</div>
    </div>
  );
}

function PointBlock({ P }) {
  const conv = P.conventional;
  const rows = Object.keys(P).filter((k) => k.startsWith("NSI")).map((k) => ({ c: k.split("=")[1], ...P[k] }));
  const all = [{ label: "DAS", fwhm: conv.fwhm_lat_mm * 1000, psl: conv.psl_dB, peak: 0, das: true },
    ...rows.map((r) => ({ label: `NSI c=${r.c}`, fwhm: r.fwhm_lat_mm * 1000, psl: r.psl_dB, peak: r.peak_vs_conv_dB }))];
  const lg = (v) => Math.log10(Math.max(v, 1));
  const max = lg(1000);
  const best = rows.find((r) => +r.c === NSI_C);
  return (
    <Panel title="Point target — beam width" sub="log scale · lateral FWHM in µm" delay={0.1}>
      <div className="logbars">
        {all.map((r, i) => (
          <div key={r.label} className="logbar">
            <span className="mono small lb-name">{r.label}</span>
            <div className="lb-track">
              <div className={`lb-fill ${r.das ? "das" : ""}`} style={{ width: `${(lg(r.fwhm) / max) * 100}%`, animationDelay: `${i * 0.12}s` }} />
              <span className="lb-val mono">{r.fwhm.toFixed(0)} µm</span>
            </div>
            <span className="mono small">peak {r.das ? "0" : sgn(r.peak, 0)} dB</span>
            <span className="mono small muted">PSL {fmt(r.psl, 0)} dB</span>
          </div>
        ))}
        <div className="lb-axis mono small muted"><span>1 µm</span><span>10</span><span>100</span><span>1000 µm</span></div>
      </div>
      {best && (
        <div className="stats tight">
          <Stat label={`Narrower than DAS (c = ${NSI_C})`} value={conv.fwhm_lat_mm / best.fwhm_lat_mm} unit="×" decimals={0} tone="ok" />
          <Stat label="Price: weaker peak" value={best.peak_vs_conv_dB} unit="dB" decimals={1} tone="warn" />
          <Stat label="Trade-off" value="smaller c → thinner, weaker" />
        </div>
      )}
    </Panel>
  );
}

function PairBlock({ W }) {
  const items = [["Conventional DAS", W.conventional.valley_dB], ["NSI", W.NSI.valley_dB]];
  return (
    <Panel title="Close pair (0.8 mm) — DAS vs NSI" sub="valley between the wires at the centre line" delay={0.2}>
      <div className="pair-compare">
        {items.map(([n, v]) => (
          <div key={n} className="pc">
            <div className="small">{n}</div>
            <div className="vm-track"><div className="vm-thresh" style={{ left: "50%" }} /><div className="vm-fill" style={{ width: `${Math.min(100, (-v / 6) * 100)}%` }} /></div>
            <div className="mono small">{fmt(v, 2)} dB <span className="muted">(−3 dB needed)</span></div>
          </div>
        ))}
      </div>
      <div className="note warn-note">
        <b>Artifact, documented not fixed:</b> the symmetric wires give opposite-sign echoes in the zero-mean beam, which cancel at the
        centre line. That looks like a null with a bridge, so NSI draws one false peak halfway between the wires.
      </div>
    </Panel>
  );
}

function ContrastBlock({ C }) {
  const [a, b] = Object.keys(C);
  const rows = [
    ["CR anechoic", C[a].anechoic.CR_dB, C[b].anechoic.CR_dB, "dB"],
    ["CR hyperechoic", C[a].hyperechoic.CR_dB, C[b].hyperechoic.CR_dB, "dB"],
    ["CNR anechoic", C[a].anechoic.CNR, C[b].anechoic.CNR, ""],
    ["CNR hyperechoic", C[a].hyperechoic.CNR, C[b].hyperechoic.CNR, ""],
  ];
  return (
    <Panel title="Contrast phantom — DAS vs NSI" sub={`${a} vs ${b}`} delay={0.3}>
      <div className="vs-table">
        <div className="vs-h"><span /><span className="mono small">DAS</span><span className="mono small">NSI</span><span /></div>
        {rows.map(([n, x, y, u]) => {
          const m = Math.max(Math.abs(x), Math.abs(y)) || 1;
          return (
            <div key={n} className="vs-row">
              <span className="small">{n}</span>
              <div className="vs-bar"><div className="das" style={{ width: `${(Math.abs(x) / m) * 100}%` }} /><span className="mono small">{u === "dB" ? sgn(x, 1) : fmt(x, 2)} {u}</span></div>
              <div className="vs-bar"><div className="nsi" style={{ width: `${(Math.abs(y) / m) * 100}%` }} /><span className="mono small">{u === "dB" ? sgn(y, 1) : fmt(y, 2)} {u}</span></div>
              <span className={`chip ${Math.abs(y) < Math.abs(x) ? "warn" : "ok"}`}>{Math.abs(y) < Math.abs(x) ? "lower" : "higher"}</span>
            </div>
          );
        })}
      </div>
      <div className="ruler-title small muted">Speckle SNR: NSI makes the speckle thin and weak (under-developed)</div>
      <SnrGauge items={[{ v: C[a].speckle_SNR, label: "DAS" }, { v: C[b].speckle_SNR, label: "NSI" }]} />
    </Panel>
  );
}

export default function Step5Viz({ data }) {
  const d = data || {};
  return (
    <>
      <Panel title="Three receive apodizations on the same RF data"><Weights /></Panel>
      {d["NSI POINT"] && <PointBlock P={d["NSI POINT"]} />}
      {d["NSI PAIR"] && <PairBlock W={d["NSI PAIR"]} />}
      {d["NSI CONTRAST"] && <ContrastBlock C={d["NSI CONTRAST"]} />}
    </>
  );
}

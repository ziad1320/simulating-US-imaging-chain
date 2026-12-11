import React from "react";
import { Panel, Ruler, Stat, fmt, sgn } from "./common.jsx";

// ---------------------------------------------------------------- point target
function PsfTarget({ P }) {
  // ±1.2 mm around the true point, drawn to scale: PSF ellipse = lateral x axial FWHM
  const S = 220, half = 1.2, k = S / (2 * half);
  const cx = S / 2 + P.peak_x_mm * k, cz = S / 2 + (P.peak_z_mm - 19) * k;
  return (
    <svg viewBox={`0 0 ${S} ${S}`} className="psf">
      <defs>
        <radialGradient id="psfg">
          <stop offset="0" stopColor="#fff" stopOpacity="1" />
          <stop offset=".5" stopColor="#bfe9ff" stopOpacity=".55" />
          <stop offset="1" stopColor="#3fe0ff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {[-1, -0.5, 0, 0.5, 1].map((v) => (
        <g key={v} className="grid">
          <line x1={S / 2 + v * k} x2={S / 2 + v * k} y1="0" y2={S} />
          <line y1={S / 2 + v * k} y2={S / 2 + v * k} x1="0" x2={S} />
        </g>
      ))}
      <ellipse cx={cx} cy={cz} rx={P.fwhm_lat_mm * k} ry={P.fwhm_ax_mm * k} fill="url(#psfg)" className="pop" />
      <ellipse cx={cx} cy={cz} rx={(P.fwhm_lat_mm / 2) * k} ry={(P.fwhm_ax_mm / 2) * k} className="psf-ring pop" />
      <line x1={S / 2 - 12} x2={S / 2 + 12} y1={S / 2} y2={S / 2} className="cross" />
      <line y1={S / 2 - 12} y2={S / 2 + 12} x1={S / 2} x2={S / 2} className="cross" />
      <text x="6" y="14" className="tick">true point (0, 19) mm</text>
      <text x="6" y={S - 6} className="tick">grid 0.5 mm · ellipse = −6 dB</text>
    </svg>
  );
}

function PointBlock({ P }) {
  return (
    <Panel title="Point target — the system's blur (PSF)" sub="0° plane wave, 32-element rectangular DAS">
      <div className="row">
        <PsfTarget P={P} />
        <div className="grow">
          <div className="stats tight">
            <Stat label="Peak depth" value={P.peak_z_mm} unit="mm" decimals={3} note={`true 19.000 · error ${sgn((P.peak_z_mm - 19) * 1000, 0)} µm`} />
            <Stat label="Peak lateral" value={P.peak_x_mm} unit="mm" decimals={3} note={`true 0 · error ${sgn(P.peak_x_mm * 1000, 0)} µm`} />
            <Stat label="Axial FWHM" value={P.fwhm_ax_mm} unit="mm" decimals={2} note="≈ c/2B = 0.2–0.3 mm" />
            <Stat label="Own DAS vs MUST" value={P.rms_diff_vs_pymust_dB} unit="dB RMS" decimals={2} tone="ok" note="second opinion: pymust.dasmtx" />
          </div>
          <div className="ruler-title small muted">Lateral FWHM (mm): measured vs theory</div>
          <Ruler min={0.65} max={0.9} unit="mm" fmt={(x) => x.toFixed(2)}
            markers={[
              { v: P.theory_fwhm_rx_mm, label: `sinc ${fmt(P.theory_fwhm_rx_mm, 3)}`, tone: "faint", above: false },
              { v: P.fwhm_lat_mm, label: `own DAS ${fmt(P.fwhm_lat_mm, 3)}`, tone: "accent", big: true, above: true },
              { v: P.theory_eq11_mm, label: `1.41λF# ${fmt(P.theory_eq11_mm, 3)}`, tone: "faint", above: false },
            ]} />
          <div className="ruler-title small muted">Peak side lobe (dB): broadband pulse smears the side lobes</div>
          <Ruler min={-30} max={0} unit="dB" fmt={(x) => x.toFixed(0)}
            markers={[
              { v: P.peak_sidelobe_dB, label: `measured ${fmt(P.peak_sidelobe_dB, 1)}`, tone: "accent", big: true, above: true },
              { v: -13.3, label: "ideal rect −13.3", tone: "faint", above: false },
            ]} />
        </div>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------- wires
function DepthRuler({ W }) {
  const H = 230, Z = (z) => 12 + ((z - 5) / 30) * (H - 24);
  const wires = [10, 20, 30].map((z) => ({ z, est: W[`wire_${z}mm_est_z_mm`] }));
  return (
    <svg viewBox={`0 0 260 ${H}`} className="depth">
      <line x1="40" x2="40" y1="10" y2={H - 10} className="axis" />
      {[5, 10, 15, 20, 25, 30, 35].map((z) => (
        <g key={z}><line x1="36" x2="44" y1={Z(z)} y2={Z(z)} className="axis" /><text x="30" y={Z(z) + 4} textAnchor="end" className="tick">{z}</text></g>
      ))}
      <text x="6" y={H - 2} className="tick">z [mm]</text>
      {wires.map((w, i) => (
        <g key={w.z} className="pop" style={{ animationDelay: `${0.2 + i * 0.2}s` }}>
          <line x1="44" x2="120" y1={Z(w.z)} y2={Z(w.z)} className="trueline" />
          <circle cx="120" cy={Z(w.est)} r="6" className="wire-dot" />
          <text x="134" y={Z(w.z) - 2} className="tick">est. {fmt(w.est, 3)} mm</text>
          <text x="134" y={Z(w.z) + 11} className="tick ok">Δ {sgn((w.est - w.z) * 1000, 0)} µm</text>
        </g>
      ))}
    </svg>
  );
}

function PairViz({ W }) {
  // two wires 0.8 mm apart, each blurred by the lateral FWHM -> they merge
  const fw = W.fwhm_lat_wire20mm_mm || 0.83, sep = 0.8;
  const Wd = 300, H = 130, X = (x) => Wd / 2 + (x / 1.6) * (Wd / 2 - 10);
  const s = fw / 2.355;
  const pts = [], a = [], b = [];
  for (let i = 0; i <= 200; i++) {
    const x = -1.6 + (3.2 * i) / 200;
    const g1 = Math.exp(-((x + sep / 2) ** 2) / (2 * s * s)), g2 = Math.exp(-((x - sep / 2) ** 2) / (2 * s * s));
    const y = (v) => H - 22 - v * (H - 44);
    a.push(`${X(x)},${y(g1)}`); b.push(`${X(x)},${y(g2)}`);
    pts.push([x, g1 + g2]);
  }
  const m = Math.max(...pts.map((p) => p[1]));
  const sum = pts.map(([x, v]) => `${X(x)},${H - 22 - (v / m) * (H - 44)}`);
  const resolved = W["pair_separated_(valley<-3dB)"];
  return (
    <div className="row">
      <svg viewBox={`0 0 ${Wd} ${H}`} className="plot">
        <polyline points={a.join(" ")} className="trace faint" />
        <polyline points={b.join(" ")} className="trace faint" />
        <polyline points={sum.join(" ")} className="trace draw" />
        {[-sep / 2, sep / 2].map((x) => <line key={x} x1={X(x)} x2={X(x)} y1={H - 22} y2={H - 14} className="wiretick" />)}
        <text x={Wd / 2} y={H - 2} textAnchor="middle" className="tick">schematic: 2 wires, FWHM {fmt(fw, 2)} mm each</text>
      </svg>
      <div className="valley">
        <div className="valley-meter">
          <div className="vm-scale"><span>0 dB</span><span>−3 dB</span><span>−6 dB</span></div>
          <div className="vm-track">
            <div className="vm-thresh" style={{ left: "50%" }} />
            <div className="vm-fill" style={{ width: `${Math.min(100, (-W.pair_valley_dB / 6) * 100)}%` }} />
          </div>
        </div>
        <div className="mono">valley {fmt(W.pair_valley_dB, 2)} dB</div>
        <span className={`chip ${resolved ? "ok" : "warn"}`}>{resolved ? "resolved" : "not resolved — expected"}</span>
        <div className="small muted">A dip below −3 dB is needed to see two wires. 0.8 mm ≈ the beam width, so they blend.</div>
      </div>
    </div>
  );
}

function WiresBlock({ W }) {
  return (
    <Panel title="Wire phantom — geometry check" sub="echo time → depth" delay={0.1}>
      <div className="row">
        <DepthRuler W={W} />
        <div className="grow">
          <div className="small muted" style={{ marginBottom: 6 }}>Close pair at 18 mm</div>
          <PairViz W={W} />
          <div className="stats tight">
            <Stat label="Lateral FWHM @ 20 mm" value={W.fwhm_lat_wire20mm_mm} unit="mm" decimals={3} />
          </div>
        </div>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------- contrast
export function CrBars({ rows, ref12 = true }) {
  // rows: [{label, an, hy}] diverging bars of contrast ratio (dB): anechoic left, hyperechoic right
  const W = 520, L = 112, R = 505;
  const lo = Math.min(-20, ...rows.map((r) => r.an)) - 4, hi = Math.max(16, ...rows.map((r) => r.hy)) + 2;
  const k = (R - L) / (hi - lo), X0 = L - lo * k, rh = 54;
  const H = rows.length * rh + 26;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="crbars">
      {ref12 && <g><line x1={X0 + 12 * k} x2={X0 + 12 * k} y1="2" y2={H - 20} className="axis dashed" />
        <text x={X0 + 12 * k} y={H - 6} textAnchor="middle" className="tick warn">true +12</text></g>}
      {[-30, -20, -10, 0].map((v) => <text key={v} x={X0 + v * k} y={H - 6} textAnchor="middle" className="tick faint">{v} dB</text>)}
      {rows.map((r, i) => {
        const y = 6 + i * rh, an = Math.max(lo, r.an);
        return (
          <g key={r.label}>
            <text x="0" y={y + 27} className="tick strong">{r.label}</text>
            <rect x={X0 + an * k} y={y} width={-an * k} height="20" rx="3" className="bar an grow-x" style={{ transformOrigin: `${X0}px 0` }} />
            <text x={X0 + an * k + 6} y={y + 14} className="barlabel">anechoic {fmt(r.an, 1)}</text>
            <rect x={X0} y={y + 24} width={Math.max(0, r.hy) * k} height="20" rx="3" className="bar hy grow-x" style={{ transformOrigin: `${X0}px 0` }} />
            <text x={X0 + Math.max(0, r.hy) * k - 6} y={y + 38} textAnchor="end" className="barlabel">hyper {sgn(r.hy, 1)}</text>
          </g>
        );
      })}
      <line x1={X0} x2={X0} y1="2" y2={H - 20} className="axis" />
    </svg>
  );
}

export function SnrGauge({ items }) {
  // speckle SNR against the fully developed (Rayleigh) value 1.91
  const tones = ["accent", "accent2"];
  return (
    <>
      <Ruler min={0} max={2.2} fmt={(x) => x.toFixed(1)}
        markers={[{ v: 1.91, label: "Rayleigh 1.91", tone: "warn", above: false },
          ...items.map((it, i) => ({ v: it.v, label: fmt(it.v, 2), tone: tones[i], big: true, above: true }))]} />
      <div className="legend small">
        {items.map((it, i) => <span key={it.label}><i className={`lg ${tones[i]}`} />{it.label}: {fmt(it.v, 2)}</span>)}
        <span><i className="lg warn" />fully developed speckle: 1.91</span>
      </div>
    </>
  );
}

function ContrastBlock({ C }) {
  const keys = Object.keys(C);
  const rows = keys.map((k) => ({ label: k.replace(" compounded", "").replace(" (0 deg)", " (0°)"), an: C[k].anechoic.CR_dB, hy: C[k].hyperechoic.CR_dB }));
  return (
    <Panel title="Contrast phantom — cysts and speckle" sub="compounding sums angles before the envelope" delay={0.2}>
      <CrBars rows={rows} />
      <div className="stats tight">
        {keys.map((k) => (
          <React.Fragment key={k}>
            <Stat label={`CNR anechoic · ${rows[keys.indexOf(k)].label}`} value={C[k].anechoic.CNR} decimals={2} />
            <Stat label={`CNR hyper · ${rows[keys.indexOf(k)].label}`} value={C[k].hyperechoic.CNR} decimals={2} />
          </React.Fragment>
        ))}
      </div>
      <div className="ruler-title small muted">Speckle SNR (mean / std of the background envelope)</div>
      <SnrGauge items={keys.map((k, i) => ({ v: C[k].speckle_SNR, label: rows[i].label }))} />
    </Panel>
  );
}

export default function Step4Viz({ data }) {
  const d = data || {};
  return (
    <>
      {d.POINT && <PointBlock P={d.POINT} />}
      {d.WIRES && <WiresBlock W={d.WIRES} />}
      {d.CONTRAST && <ContrastBlock C={d.CONTRAST} />}
    </>
  );
}

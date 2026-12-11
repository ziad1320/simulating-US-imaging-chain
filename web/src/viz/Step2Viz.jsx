import React, { useEffect, useRef } from "react";
import { CountUp, Panel } from "./common.jsx";

// Geometry from src/lib/config.py (drawn here, the counts come from the script output)
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const gauss = (r) => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());

function useCanvas(draw, deps) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    const dpr = window.devicePixelRatio || 1;
    const w = c.clientWidth, h = c.clientHeight;
    c.width = w * dpr; c.height = h * dpr;
    const g = c.getContext("2d");
    g.scale(dpr, dpr);
    g.fillStyle = "#04070a"; g.fillRect(0, 0, w, h);
    let frame = 0, raf;
    const steps = 24;
    const loop = () => { draw(g, w, h, (frame + 1) / steps); if (++frame < steps) raf = requestAnimationFrame(loop); };
    loop();
    return () => cancelAnimationFrame(raf);
  }, deps); // eslint-disable-line
  return ref;
}

function PointCanvas() {
  const ref = useCanvas((g, w, h, k) => {
    // 4 x 4 mm window around (0, 19) mm
    g.fillStyle = "#04070a"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(120,200,230,.12)";
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo((w * i) / 4, 0); g.lineTo((w * i) / 4, h); g.stroke(); g.beginPath(); g.moveTo(0, (h * i) / 4); g.lineTo(w, (h * i) / 4); g.stroke(); }
    const r = 4 + 10 * (1 - k);
    g.fillStyle = "#ff5a5f"; g.shadowColor = "#ff5a5f"; g.shadowBlur = 16;
    g.beginPath(); g.arc(w / 2, h / 2, Math.max(4, r), 0, 7); g.fill(); g.shadowBlur = 0;
    g.fillStyle = "#7fa3b5"; g.font = "11px IBM Plex Mono";
    g.fillText("(0, 19) mm", w / 2 + 10, h / 2 - 8); g.fillText("4 × 4 mm", 6, h - 6);
  }, []);
  return <canvas ref={ref} className="phcanvas" />;
}

function WiresCanvas() {
  const ref = useCanvas((g, w, h, k) => {
    const X = (x) => ((x + 10) / 20) * w, Z = (z) => ((z - 6) / 28) * h;
    const r = rng(1234);
    const n = Math.floor(4480 * k);
    g.fillStyle = "#04070a"; g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(170,190,200,.35)";
    for (let i = 0; i < n; i++) { const x = -10 + 20 * r(), z = 6 + 28 * r(); g.fillRect(X(x), Z(z), 1, 1); }
    g.fillStyle = "#ff5a5f"; g.shadowColor = "#ff5a5f"; g.shadowBlur = 10;
    [[0, 10], [0, 20], [0, 30], [-0.4, 18], [0.4, 18]].forEach(([x, z]) => { g.beginPath(); g.arc(X(x), Z(z), 3.2, 0, 7); g.fill(); });
    g.shadowBlur = 0; g.fillStyle = "#7fa3b5"; g.font = "11px IBM Plex Mono";
    g.fillText("10", X(0) + 10, Z(10) + 4); g.fillText("20", X(0) + 10, Z(20) + 4); g.fillText("30 mm", X(0) + 10, Z(30) + 4);
    g.fillText("pair 0.8 mm", X(0.4) + 10, Z(18) - 4);
  }, []);
  return <canvas ref={ref} className="phcanvas" />;
}

function ContrastCanvas() {
  const ref = useCanvas((g, w, h, k) => {
    const X = (x) => ((x + 15) / 30) * w, Z = (z) => ((z - 10) / 30) * h;
    const r = rng(99);
    const total = 36000, n = Math.floor(total * k);
    g.fillStyle = "#04070a"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
      const x = -15 + 30 * r(), z = 10 + 30 * r();
      let a = Math.abs(gauss(r));
      if ((x + 6) ** 2 + (z - 20) ** 2 < 16) continue; // anechoic: strength x 0
      if ((x - 6) ** 2 + (z - 30) ** 2 < 16) a *= 4; // hyperechoic: strength x 4
      g.fillStyle = `rgba(215,228,235,${Math.min(0.9, 0.12 + a * 0.18)})`;
      const s = a > 3 ? 1.6 : 1;
      g.fillRect(X(x), Z(z), s, s);
    }
    g.lineWidth = 2;
    g.strokeStyle = "#3fa9ff"; g.beginPath(); g.arc(X(-6), Z(20), (4 / 30) * w, 0, 7); g.stroke();
    g.strokeStyle = "#ff5a5f"; g.beginPath(); g.arc(X(6), Z(30), (4 / 30) * w, 0, 7); g.stroke();
  }, []);
  return <canvas ref={ref} className="phcanvas" />;
}

function CellViz({ perCell }) {
  const r = rng(5);
  const pts = Array.from({ length: perCell || 0 }, () => {
    const a = 2 * Math.PI * r(), rad = Math.sqrt(r());
    return [60 + Math.cos(a) * rad * 46, 30 + Math.sin(a) * rad * 13];
  });
  return (
    <svg viewBox="0 0 120 60" className="cellviz">
      <ellipse cx="60" cy="30" rx="50" ry="16" className="cell" />
      {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.8" className="cell-dot pop" style={{ animationDelay: `${i * 0.05}s` }} />)}
      <text x="60" y="58" textAnchor="middle" className="tick">1.2 × 0.3 mm cell</text>
    </svg>
  );
}

export default function Step2Viz({ data }) {
  const c = data?.counts || {};
  const cards = [
    { k: "point", label: "Point", what: "1 scatterer at (0, 19) mm — tests resolution", C: PointCanvas },
    { k: "wires", label: "Wires", what: "3 wires + a 0.8 mm close pair over weak speckle", C: WiresCanvas },
    { k: "contrast", label: "Contrast", what: "speckle field with an anechoic and a hyperechoic cyst", C: ContrastCanvas },
  ];
  return (
    <>
      <div className="phantoms">
        {cards.map(({ k, label, what, C }, i) => (
          <div key={k} className="phantom reveal" style={{ animationDelay: `${i * 0.15}s` }}>
            <C />
            <div className="phantom-meta">
              <div className="phantom-name">{label}</div>
              <div className="phantom-count mono"><CountUp value={c[k]} /> <span className="muted">scatterers</span></div>
              <div className="small muted">{what}</div>
            </div>
          </div>
        ))}
      </div>
      <Panel title="Speckle needs enough scatterers per resolution cell" delay={0.45} className="row-panel">
        <CellViz perCell={data?.perCell} />
        <div>
          <div className="big mono">~<CountUp value={data?.perCell} /> <span className="muted small">scatterers / cell</span></div>
          <div className="small muted">
            at {data?.density ?? "—"} scatterers per mm² (full density). Fully developed speckle needs ≥ 10 per cell;
            its envelope is Rayleigh distributed with speckle SNR ≈ 1.91.
          </div>
        </div>
      </Panel>
    </>
  );
}

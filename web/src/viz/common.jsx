import React, { useEffect, useRef, useState } from "react";

export function CountUp({ value, decimals = 0, duration = 900, suffix = "", as: Tag = "span" }) {
  const [v, setV] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (value === null || value === undefined || isNaN(value)) return;
    const start = performance.now(), a = from.current, b = value;
    let raf;
    const tick = (now) => {
      const k = Math.min(1, (now - start) / duration);
      const e = 1 - Math.pow(1 - k, 3);
      setV(a + (b - a) * e);
      if (k < 1) raf = requestAnimationFrame(tick);
      else from.current = b;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  if (value === null || value === undefined || isNaN(value)) return <Tag>—</Tag>;
  return <Tag>{v.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}{suffix}</Tag>;
}

export function Stat({ label, value, unit, decimals = 2, note, tone }) {
  return (
    <div className={`stat ${tone || ""}`}>
      <div className="stat-label">{label}</div>
      <div className={`stat-value mono ${typeof value === "string" && value.length > 12 ? "text" : ""}`}>
        {typeof value === "number" ? <CountUp value={value} decimals={decimals} /> : value ?? "—"}
        {unit && <span className="stat-unit"> {unit}</span>}
      </div>
      {note && <div className="stat-note">{note}</div>}
    </div>
  );
}

export function Panel({ title, sub, children, delay = 0, className = "" }) {
  return (
    <div className={`panel reveal ${className}`} style={{ animationDelay: `${delay}s` }}>
      {(title || sub) && (
        <div className="panel-head">
          {title && <h4>{title}</h4>}
          {sub && <span className="muted small">{sub}</span>}
        </div>
      )}
      {children}
    </div>
  );
}

// horizontal scale with labelled markers: [{v, label, tone, above}]
export function Ruler({ min, max, markers, unit, ticks = 5, band, height = 80, fmt = (x) => x.toFixed(2) }) {
  const W = 440, P = 24;
  const X = (v) => P + ((v - min) / (max - min)) * (W - 2 * P);
  const tk = Array.from({ length: ticks + 1 }, (_, i) => min + ((max - min) * i) / ticks);
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="ruler">
      {band && <rect x={X(band[0])} y={height / 2 - 7} width={X(band[1]) - X(band[0])} height="14" className="ruler-band" />}
      <line x1={P} x2={W - P} y1={height / 2} y2={height / 2} className="axis" />
      {tk.map((t, i) => (
        <g key={i}>
          <line x1={X(t)} x2={X(t)} y1={height / 2 - 4} y2={height / 2 + 4} className="axis" />
          <text x={X(t)} y={height - 4} className="tick" textAnchor="middle">{fmt(t)}{i === ticks && unit ? ` ${unit}` : ""}</text>
        </g>
      ))}
      {markers.map((m, i) => {
        const x = X(Math.min(max, Math.max(min, m.v)));
        const up = m.above ?? i % 2 === 0;
        return (
          <g key={i} className={`marker ${m.tone || ""} pop`} style={{ animationDelay: `${0.2 + i * 0.15}s` }}>
            <line x1={x} x2={x} y1={up ? 16 : height / 2} y2={up ? height / 2 : height - 32} />
            <circle cx={x} cy={height / 2} r={m.big ? 6 : 4} />
            <text x={x + (m.dx || 0)} y={up ? 12 : height - 21} textAnchor={m.anchor || "middle"} className="marker-label">
              {m.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export const fmt = (v, d = 2) => (v === null || v === undefined || isNaN(v) ? "—" : Number(v).toFixed(d));
export const sgn = (v, d = 1) => (v > 0 ? "+" : "") + fmt(v, d);

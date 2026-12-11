import React, { useEffect, useMemo, useState } from "react";

// The loader is a tiny ultrasound scan: a linear probe fires plane waves into a speckle
// phantom, scatterers flash as the front passes, and echo arcs travel back to the probe.
export default function Loader({ verb, detail, angle = 0, progress = null }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const t0 = performance.now();
    const id = setInterval(() => setT((performance.now() - t0) / 1000), 100);
    return () => clearInterval(id);
  }, []);

  const scat = useMemo(() => {
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    return Array.from({ length: 70 }, () => ({ x: 14 + rnd() * 192, y: 52 + rnd() * 100, r: 0.6 + rnd() * 1.3, d: rnd() }));
  }, []);

  return (
    <div className="loader" role="status" aria-live="polite">
      <svg viewBox="0 0 220 160" className="loader-svg" aria-hidden="true">
        <defs>
          <linearGradient id="beam" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--accent)" stopOpacity="0.28" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
          <clipPath id="field"><rect x="10" y="40" width="200" height="118" rx="4" /></clipPath>
        </defs>
        <rect x="10" y="40" width="200" height="118" rx="4" className="loader-field" />
        <g clipPath="url(#field)">
          <rect x="40" y="40" width="140" height="118" fill="url(#beam)" />
          {scat.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={p.r} className="loader-scat"
              style={{ animationDelay: `${((p.y - 40) / 118) * 1.6 + p.d * 0.1}s` }} />
          ))}
          <g style={{ transform: `rotate(${angle}deg)`, transformOrigin: "110px 40px", transition: "transform .6s" }}>
            {[0, 1, 2].map((k) => (
              <line key={k} x1="20" x2="200" y1="40" y2="40" className="loader-wave" style={{ animationDelay: `${k * 0.53}s` }} />
            ))}
          </g>
          {[0, 1].map((k) => (
            <circle key={k} cx={k ? 150 : 82} cy={k ? 118 : 92} r="2" className="loader-echo"
              style={{ animationDelay: `${k * 0.8 + 0.4}s` }} />
          ))}
        </g>
        {/* probe */}
        <rect x="62" y="6" width="96" height="26" rx="7" className="loader-probe" />
        <rect x="102" y="0" width="16" height="8" rx="2" className="loader-probe" />
        {Array.from({ length: 24 }, (_, i) => (
          <rect key={i} x={66 + i * 3.7} y="31" width="2.6" height="7" className="loader-el"
            style={{ animationDelay: `${Math.abs(i - 11.5) * 0.02 * Math.sign(angle || 0.0001) + 0.05}s` }} />
        ))}
      </svg>
      <div className="loader-text">
        <div className="loader-verb">{verb}<span className="dots"><i>.</i><i>.</i><i>.</i></span></div>
        <div className="loader-detail mono">{detail || " "}</div>
        {progress !== null && (
          <div className="loader-bar"><div style={{ width: `${Math.round(progress * 100)}%` }} /></div>
        )}
        <div className="loader-time mono">{t.toFixed(1)} s</div>
      </div>
    </div>
  );
}

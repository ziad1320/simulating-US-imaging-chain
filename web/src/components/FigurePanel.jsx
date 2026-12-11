import React, { useEffect, useState } from "react";
import { FIGURES } from "../steps.js";

export default function FigurePanel({ names, ready, running, urlFor }) {
  const [zoom, setZoom] = useState(null);
  useEffect(() => {
    if (!zoom) return;
    const k = (e) => e.key === "Escape" && setZoom(null);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [zoom]);

  if (!names.length) return null;
  return (
    <div className="figs">
      <div className="figs-head">
        <span className="tag">Figures</span>
        <span className="muted small">{ready ? "click to enlarge" : running ? "being drawn…" : "appear after this step runs"}</span>
      </div>
      {names.map((n, i) => {
        const meta = FIGURES[n] || { title: n, caption: "" };
        return ready ? (
          <figure key={n} className="fig-card reveal" style={{ animationDelay: `${i * 0.15}s` }}>
            <button className="fig-img" onClick={() => setZoom(n)} aria-label={`Enlarge ${meta.title}`}>
              <img src={urlFor(n)} alt={meta.title} loading="lazy" />
              <span className="scanline" />
            </button>
            <figcaption>
              <b>{meta.title}</b> <span className="mono muted">{n}</span>
              <div className="small">{meta.caption}</div>
            </figcaption>
          </figure>
        ) : (
          <div key={n} className={`fig-ghost ${running ? "busy" : ""}`}>
            <div className="ghost-icon" />
            <div>
              <b>{meta.title}</b>
              <div className="mono muted small">{n}</div>
            </div>
          </div>
        );
      })}
      {zoom && (
        <div className="lightbox" onClick={() => setZoom(null)}>
          <img src={urlFor(zoom)} alt={FIGURES[zoom]?.title} />
          <div className="lightbox-cap">{FIGURES[zoom]?.title} — {FIGURES[zoom]?.caption} <span className="muted">(Esc to close)</span></div>
        </div>
      )}
    </div>
  );
}

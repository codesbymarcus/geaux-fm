"use client";

import { useEffect, useRef, useState } from "react";

export default function SpinningRecord({ artUrl, nowPlaying }: { artUrl: string | null; nowPlaying: string }) {
  const [angle, setAngle] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const recordRef = useRef<HTMLDivElement>(null);
  const lastAngle = useRef(0);
  const currentVelocity = useRef(0);
  const animFrame = useRef<number>(0);
  const autoSpeed = 0.9;

  const getAngle = (clientX: number, clientY: number) => {
    if (!recordRef.current) return 0;
    const rect = recordRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return Math.atan2(clientY - cy, clientX - cx) * (180 / Math.PI);
  };

  useEffect(() => {
    let last = performance.now();
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      if (!isDragging) {
        currentVelocity.current += (autoSpeed - currentVelocity.current) * 0.04;
        setAngle(prev => prev + currentVelocity.current * (dt / 16));
      }
      animFrame.current = requestAnimationFrame(tick);
    };
    animFrame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animFrame.current);
  }, [isDragging]);

  // Prevent page scroll when touching the record
  useEffect(() => {
    const el = recordRef.current;
    if (!el) return;
    const prevent = (e: TouchEvent) => { if (isDragging) e.preventDefault(); };
    el.addEventListener("touchmove", prevent, { passive: false });
    return () => el.removeEventListener("touchmove", prevent);
  }, [isDragging]);

  const onStart = (clientX: number, clientY: number) => {
    lastAngle.current = getAngle(clientX, clientY);
    currentVelocity.current = 0;
    setIsDragging(true);
  };

  const onMove = (clientX: number, clientY: number) => {
    if (!isDragging) return;
    const newAngle = getAngle(clientX, clientY);
    let delta = newAngle - lastAngle.current;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    currentVelocity.current = delta * 0.5;
    setAngle(prev => prev + delta);
    lastAngle.current = newAngle;
  };

  const onEnd = () => setIsDragging(false);

  return (
    <div className="flex flex-col items-center gap-4" style={{ userSelect: "none", WebkitUserSelect: "none" }}>
      <div
        ref={recordRef}
        onMouseDown={(e) => { e.preventDefault(); onStart(e.clientX, e.clientY); }}
        onMouseMove={(e) => onMove(e.clientX, e.clientY)}
        onMouseUp={onEnd}
        onMouseLeave={onEnd}
        onTouchStart={(e) => { onStart(e.touches[0].clientX, e.touches[0].clientY); }}
        onTouchMove={(e) => { onMove(e.touches[0].clientX, e.touches[0].clientY); }}
        onTouchEnd={onEnd}
        onTouchCancel={onEnd}
        style={{
          width: "160px",
          height: "160px",
          borderRadius: "50%",
          position: "relative",
          cursor: isDragging ? "grabbing" : "grab",
          transform: `rotate(${angle}deg)`,
          willChange: "transform",
          touchAction: "none",
          WebkitTouchCallout: "none",
          boxShadow: isDragging
            ? "0 0 50px rgba(0,137,123,0.5)"
            : "0 0 30px rgba(0,137,123,0.2)",
          border: "3px solid rgba(0,137,123,0.5)",
          overflow: "hidden",
          background: artUrl ? "transparent" : "conic-gradient(from 0deg, #111 0%, #1a1a1a 25%, #111 50%, #1a1a1a 75%, #111 100%)",
          transition: isDragging ? "box-shadow 0.1s" : "box-shadow 0.4s",
        }}
      >
        {artUrl && (
          <img
            src={artUrl}
            alt="Album art"
            draggable={false}
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%", pointerEvents: "none" }}
          />
        )}
        <div style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "rgba(0,0,0,0.3)", pointerEvents: "none" }} />
        {!artUrl && (
          <>
            <div style={{ position: "absolute", inset: "14px", borderRadius: "50%", border: "1px solid rgba(255,255,255,0.05)", pointerEvents: "none" }} />
            <div style={{ position: "absolute", inset: "28px", borderRadius: "50%", border: "1px solid rgba(255,255,255,0.04)", pointerEvents: "none" }} />
            <div style={{ position: "absolute", inset: "42px", borderRadius: "50%", border: "1px solid rgba(255,255,255,0.03)", pointerEvents: "none" }} />
          </>
        )}
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
          <div style={{
            width: "36px", height: "36px", borderRadius: "50%",
            background: artUrl ? "rgba(0,0,0,0.85)" : "#00897B",
            border: "2px solid rgba(255,255,255,0.2)",
            display: "flex", alignItems: "center", justifyContent: "center"
          }}>
            <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#00897B" }} />
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center gap-2">
        <div className="flex items-center gap-2">
          <div className="flex gap-0.5 items-end">
            {[1,2,3,4].map((i) => (
              <div key={i} className="w-0.5 rounded-full" style={{
                background: "#00897B",
                height: (6 + i * 2) + "px",
                animation: isDragging ? "none" : `eq-bar ${0.7 + i * 0.15}s ease-in-out infinite`
              }} />
            ))}
          </div>
          <span className="text-xs font-black uppercase tracking-widest" style={{ color: "#00897B" }}>
            {isDragging ? "Scratch 🎧" : "Now Playing"}
          </span>
        </div>
        <p className="text-sm font-black text-white text-center max-w-xs">{nowPlaying}</p>
        {isDragging && <p className="text-xs text-gray-600">Release to resume</p>}
      </div>
    </div>
  );
}

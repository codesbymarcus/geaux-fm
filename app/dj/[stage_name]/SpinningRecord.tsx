"use client";

import { useEffect, useRef, useState } from "react";

export default function SpinningRecord({ artUrl, nowPlaying }: { artUrl: string | null; nowPlaying: string }) {
  const [angle, setAngle] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dragVelocity, setDragVelocity] = useState(0);
  const recordRef = useRef<HTMLDivElement>(null);
  const lastAngle = useRef(0);
  const lastTime = useRef(0);
  const animFrame = useRef<number>(0);
  const autoSpeed = useRef(0.9); // degrees per frame at 60fps
  const currentVelocity = useRef(0);

  const getAngleFromEvent = (clientX: number, clientY: number) => {
    if (!recordRef.current) return 0;
    const rect = recordRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return Math.atan2(clientY - cy, clientX - cx) * (180 / Math.PI);
  };

  useEffect(() => {
    let lastFrameTime = performance.now();

    const animate = (now: number) => {
      const delta = now - lastFrameTime;
      lastFrameTime = now;

      if (!isDragging) {
        // Ease back to auto spin speed
        currentVelocity.current += (autoSpeed.current - currentVelocity.current) * 0.05;
        setAngle(prev => prev + currentVelocity.current * (delta / 16));
      }
      animFrame.current = requestAnimationFrame(animate);
    };

    animFrame.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animFrame.current);
  }, [isDragging]);

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setIsDragging(true);
    lastAngle.current = getAngleFromEvent(e.clientX, e.clientY);
    lastTime.current = performance.now();
    currentVelocity.current = 0;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const newAngle = getAngleFromEvent(e.clientX, e.clientY);
    let delta = newAngle - lastAngle.current;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    const now = performance.now();
    const timeDelta = now - lastTime.current;
    currentVelocity.current = timeDelta > 0 ? (delta / timeDelta) * 16 : 0;
    setAngle(prev => prev + delta);
    lastAngle.current = newAngle;
    lastTime.current = now;
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        ref={recordRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{
          width: "160px",
          height: "160px",
          borderRadius: "50%",
          position: "relative",
          cursor: isDragging ? "grabbing" : "grab",
          transform: `rotate(${angle}deg)`,
          willChange: "transform",
          userSelect: "none",
          boxShadow: isDragging
            ? "0 0 50px rgba(0,137,123,0.5)"
            : "0 0 30px rgba(0,137,123,0.25)",
          border: "3px solid rgba(0,137,123,0.5)",
          overflow: "hidden",
          background: artUrl ? "transparent" : "conic-gradient(from 0deg, #111 0%, #1a1a1a 25%, #111 50%, #1a1a1a 75%, #111 100%)",
          transition: isDragging ? "box-shadow 0.2s" : "box-shadow 0.5s",
        }}
      >
        {artUrl && (
          <img src={artUrl} alt="Album art"
            className="absolute inset-0 w-full h-full object-cover rounded-full"
            draggable={false}
          />
        )}
        <div className="absolute inset-0 rounded-full" style={{ background: "rgba(0,0,0,0.3)" }} />
        {!artUrl && (
          <>
            <div className="absolute inset-0 rounded-full" style={{ border: "1px solid rgba(255,255,255,0.05)", margin: "14px" }} />
            <div className="absolute inset-0 rounded-full" style={{ border: "1px solid rgba(255,255,255,0.04)", margin: "28px" }} />
            <div className="absolute inset-0 rounded-full" style={{ border: "1px solid rgba(255,255,255,0.03)", margin: "42px" }} />
          </>
        )}
        {/* Center hole */}
        <div className="absolute inset-0 flex items-center justify-center">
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

      {/* Now Playing info */}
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

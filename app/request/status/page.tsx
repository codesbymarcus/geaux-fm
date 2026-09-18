"use client";

import { useEffect, useState, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { supabase } from "../../lib/supabase";

const BRAND = "#0097A7";

type RequestStatus = "pending" | "playing" | "played" | "declined";

function Confetti() {
  const colors = [BRAND, "#FFD700", "#FF6B6B", "#4ECDC4", "#FFFFFF", "#A78BFA"];
  const pieces = Array.from({ length: 60 }, (_, i) => ({
    id: i,
    left: Math.random() * 100,
    delay: Math.random() * 0.5,
    duration: 1.5 + Math.random() * 2,
    color: colors[Math.floor(Math.random() * colors.length)],
    size: 4 + Math.random() * 6,
    rotation: Math.random() * 360,
    drift: (Math.random() - 0.5) * 80,
  }));

  return (
    <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 100, overflow: "hidden" }}>
      <style>{`
        @keyframes confetti-fall {
          0% { transform: translateY(-20px) translateX(0px) rotate(0deg); opacity: 1; }
          100% { transform: translateY(100vh) translateX(var(--drift)) rotate(720deg); opacity: 0; }
        }
      `}</style>
      {pieces.map(p => (
        <div key={p.id} style={{
          position: "absolute",
          top: "-10px",
          left: p.left + "%",
          width: p.size + "px",
          height: p.size * 1.5 + "px",
          background: p.color,
          borderRadius: "2px",
          // @ts-ignore
          "--drift": p.drift + "px",
          animation: `confetti-fall ${p.duration}s ease-in ${p.delay}s forwards`,
        } as React.CSSProperties} />
      ))}
    </div>
  );
}

function MiniRecord({ artUrl, spinning }: { artUrl: string | null; spinning: boolean }) {
  const [angle, setAngle] = useState(0);
  const animRef = useRef<number>(0);

  useEffect(() => {
    if (!spinning) return;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      setAngle(prev => prev + 0.9 * (dt / 16));
      animRef.current = requestAnimationFrame(tick);
    };
    animRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animRef.current);
  }, [spinning]);

  return (
    <div style={{
      width: "180px", height: "180px", borderRadius: "50%", position: "relative",
      transform: `rotate(${angle}deg)`, willChange: "transform",
      boxShadow: "0 0 30px rgba(0,151,167,0.25)",
      border: "3px solid rgba(0,151,167,0.5)", overflow: "hidden",
      background: artUrl ? "transparent" : "conic-gradient(from 0deg, #111 0%, #1a1a1a 25%, #111 50%, #1a1a1a 75%, #111 100%)",
    }}>
      {artUrl && (
        <img src={artUrl} alt="Album art" draggable={false}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%", pointerEvents: "none" }} />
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
          background: artUrl ? "rgba(0,0,0,0.85)" : BRAND,
          border: "2px solid rgba(255,255,255,0.2)",
          display: "flex", alignItems: "center", justifyContent: "center"
        }}>
          <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: BRAND }} />
        </div>
      </div>
    </div>
  );
}

function EqBars() {
  return (
    <div className="flex gap-0.5 items-end">
      <style>{`
        @keyframes eq-bar { 0%, 100% { height: 6px; } 50% { height: 14px; } }
      `}</style>
      {[1,2,3,4].map(i => (
        <div key={i} className="w-0.5 rounded-full" style={{
          background: BRAND,
          height: (6 + i * 2) + "px",
          animation: `eq-bar ${0.7 + i * 0.15}s ease-in-out infinite`
        }} />
      ))}
    </div>
  );
}

function StatusPage() {
  const params = useSearchParams();
  const djSlug = params.get("dj") || "";
  const djName = params.get("djName") || "the DJ";
  const song = params.get("song") || "";
  const artist = params.get("artist") || "";
  const tip = params.get("tip") || "0";

  const [status, setStatus] = useState<RequestStatus>("pending");
  const [requestId, setRequestId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showConfetti, setShowConfetti] = useState(false);
  const [djNowPlaying, setDjNowPlaying] = useState<string | null>(null);
  const [djNowPlayingArt, setDjNowPlayingArt] = useState<string | null>(null);
  const [djId, setDjId] = useState<string | null>(null);
  const prevStatus = useRef<RequestStatus>("pending");

  // Find the DJ and their now playing
  useEffect(() => {
    async function loadDJ() {
      const { data } = await supabase
        .from("djs")
        .select("id, now_playing, now_playing_art")
        .eq("url_slug", djSlug)
        .single();
      if (data) {
        setDjId(data.id);
        setDjNowPlaying(data.now_playing || null);
        setDjNowPlayingArt(data.now_playing_art || null);
      }
    }
    if (djSlug) loadDJ();
  }, [djSlug]);

  // Subscribe to DJ now playing changes
  useEffect(() => {
    if (!djId) return;
    const channel = supabase
      .channel("dj-nowplaying-" + djId)
      .on("postgres_changes", {
        event: "UPDATE", schema: "public", table: "djs", filter: "id=eq." + djId,
      }, (payload: any) => {
        if (payload.new) {
          setDjNowPlaying(payload.new.now_playing || null);
          setDjNowPlayingArt(payload.new.now_playing_art || null);
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [djId]);

  // Find the patron's request
  useEffect(() => {
    async function findRequest() {
      const { data: { user } } = await supabase.auth.getUser();
      let query = supabase
        .from("song_requests")
        .select("id, status")
        .ilike("song_title", "%" + song + "%")
        .order("created_at", { ascending: false })
        .limit(1);
      if (user) query = query.eq("patron_id", user.id);
      const { data } = await query;
      if (data && data.length > 0) {
        setRequestId(data[0].id);
        setStatus(data[0].status as RequestStatus);
      }
      setLoading(false);
    }
    const timeout = setTimeout(findRequest, 2000);
    return () => clearTimeout(timeout);
  }, [song]);

  // Retry if not found
  useEffect(() => {
    if (!loading && !requestId) {
      const retry = setInterval(async () => {
        const { data: { user } } = await supabase.auth.getUser();
        let query = supabase
          .from("song_requests")
          .select("id, status")
          .ilike("song_title", "%" + song + "%")
          .order("created_at", { ascending: false })
          .limit(1);
        if (user) query = query.eq("patron_id", user.id);
        const { data } = await query;
        if (data && data.length > 0) {
          setRequestId(data[0].id);
          setStatus(data[0].status as RequestStatus);
          clearInterval(retry);
        }
      }, 3000);
      return () => clearInterval(retry);
    }
  }, [loading, requestId, song]);

  // Subscribe to request status changes
  useEffect(() => {
    if (!requestId) return;
    const channel = supabase
      .channel("request-status-" + requestId)
      .on("postgres_changes", {
        event: "UPDATE", schema: "public", table: "song_requests", filter: "id=eq." + requestId,
      }, (payload: any) => {
        if (payload.new?.status) {
          const newStatus = payload.new.status as RequestStatus;
          if (newStatus === "playing" && prevStatus.current === "pending") {
            setShowConfetti(true);
            setTimeout(() => setShowConfetti(false), 4000);
          }
          prevStatus.current = newStatus;
          setStatus(newStatus);
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [requestId]);

  const isYourSong = status === "playing" || status === "played";

  return (
    <div className="min-h-screen bg-black flex flex-col" style={{ fontFamily: "Space Grotesk, sans-serif" }}>
      {showConfetti && <Confetti />}

      <div className="flex items-center justify-between px-5 pt-14 pb-4 border-b border-white/5">
        <a href={"/dj/" + djSlug} className="text-gray-600 hover:text-white transition">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
        </a>
        <p className="text-xs font-black uppercase tracking-widest text-gray-600">GEAUX<span style={{ color: BRAND }}>.FM</span></p>
        <div style={{ width: 20 }} />
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-6 max-w-md mx-auto w-full">
        {loading ? (
          <div className="text-center">
            <div className="w-10 h-10 rounded-full border-2 border-t-transparent animate-spin mx-auto mb-4" style={{ borderColor: BRAND, borderTopColor: "transparent" }} />
            <p className="text-sm text-gray-500">Finding your request...</p>
          </div>
        ) : (
          <div className="w-full text-center space-y-6">

            {/* Spinning Record */}
            <div className="flex flex-col items-center gap-3">
              <MiniRecord
                artUrl={djNowPlayingArt}
                spinning={status !== "declined"}
              />

              {/* Now Playing Label */}
              {status === "pending" && djNowPlaying && (
                <div className="flex items-center gap-2">
                  <EqBars />
                  <span className="text-xs font-black uppercase tracking-widest" style={{ color: BRAND }}>Now Playing</span>
                </div>
              )}
              {status === "pending" && djNowPlaying && (
                <p className="text-sm text-gray-400">{djNowPlaying}</p>
              )}

              {status === "playing" && (
                <div className="flex items-center gap-2">
                  <EqBars />
                  <span className="text-xs font-black uppercase tracking-widest" style={{ color: BRAND }}>Your Song is Playing!</span>
                </div>
              )}

              {status === "played" && (
                <div className="flex items-center gap-2">
                  <span className="text-lg" style={{ color: BRAND }}>✓</span>
                  <span className="text-xs font-black uppercase tracking-widest" style={{ color: BRAND }}>Your Song Was Played</span>
                </div>
              )}

              {status === "declined" && (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black uppercase tracking-widest" style={{ color: "#EF4444" }}>DJ Passed on This One</span>
                </div>
              )}
            </div>

            {/* Your Request Card */}
            <div className="rounded-2xl p-4 text-left" style={{
              background: status === "playing" ? "rgba(0,151,167,0.08)" : "rgba(255,255,255,0.04)",
              border: "1px solid " + (status === "playing" ? "rgba(0,151,167,0.3)" : "rgba(255,255,255,0.08)"),
              transition: "all 0.5s ease"
            }}>
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs uppercase tracking-widest" style={{ color: status === "playing" ? BRAND : "#6B7280" }}>
                  {status === "pending" ? "Your Request" : status === "playing" ? "Now Playing" : status === "played" ? "Played" : "Declined"}
                </p>
                {status === "pending" && (
                  <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                    <span className="text-xs text-amber-400">In Queue</span>
                  </span>
                )}
              </div>
              <p className="font-black text-white text-lg">{song}</p>
              {artist && <p className="text-sm text-gray-500">{artist}</p>}
              <div className="flex items-center justify-between mt-3 pt-3 border-t border-white/5">
                <p className="text-xs text-gray-600">Sent to {djName}</p>
                {Number(tip) > 0 && <p className="text-xs font-bold" style={{ color: BRAND }}>${tip} tip</p>}
              </div>
            </div>

            {/* Declined message */}
            {status === "declined" && Number(tip) > 0 && (
              <p className="text-xs text-gray-600">Your hold has been released and you were not charged.</p>
            )}

            {/* Auto-update notice */}
            {status === "pending" && (
              <p className="text-xs text-gray-700">This page updates automatically</p>
            )}

            {/* Actions */}
            <div className="space-y-2 pt-2">
              <a href={"/dj/" + djSlug} className="block w-full py-3 rounded-xl font-black text-xs tracking-widest uppercase text-white text-center transition" style={{ background: BRAND }}>
                {status === "played" || status === "declined" ? "REQUEST ANOTHER SONG" : "BACK TO " + djName.toUpperCase()}
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function StatusPageWrapper() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: BRAND, borderTopColor: "transparent" }} />
      </div>
    }>
      <StatusPage />
    </Suspense>
  );
}

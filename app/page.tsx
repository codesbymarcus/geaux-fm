"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { supabase } from "./lib/supabase";
import RequestModal from "./components/RequestModal";
import TipModal from "./dj/[stage_name]/TipModal";

type SearchResult = {
  id: string;
  stage_name: string;
  url_slug: string;
  is_live: boolean;
  current_venue: string | null;
  latitude: number | null;
  longitude: number | null;
  distance_mi?: number;
};

const FullTurntable = () => (
  <svg viewBox="0 0 120 100" xmlns="http://www.w3.org/2000/svg" className="w-full h-full" preserveAspectRatio="xMidYMid meet">
    <rect x="2" y="2" width="116" height="96" rx="4" fill="#2a2a2a" stroke="#444" strokeWidth="0.5" />
    <rect x="6" y="6" width="108" height="88" rx="2" fill="#0a0a0a" />
    <circle cx="50" cy="50" r="3" fill="#444" />
    <circle cx="50" cy="50" r="1.5" fill="#666" />
    <g style={{ animation: "spin-vinyl 4s linear infinite", transformOrigin: "50px 50px" }}>
      <circle cx="50" cy="50" r="36" fill="#0a0a0a" stroke="#00897B" strokeWidth="0.6" />
      <circle cx="50" cy="50" r="32" fill="none" stroke="#1a4a30" strokeWidth="0.3" />
      <circle cx="50" cy="50" r="26" fill="none" stroke="#1a4a30" strokeWidth="0.3" />
      <circle cx="50" cy="50" r="20" fill="none" stroke="#1a4a30" strokeWidth="0.3" />
      <path d="M 50 50 L 50 14 A 36 36 0 0 1 80 35 Z" fill="rgba(0, 137, 123, 0.18)" />
      <circle cx="50" cy="50" r="12" fill="#00897B" />
      <circle cx="50" cy="50" r="2" fill="#0a0a0a" />
    </g>
    <line x1="100" y1="20" x2="72" y2="42" stroke="#888" strokeWidth="1.4" strokeLinecap="round" />
    <circle cx="100" cy="20" r="3" fill="#666" stroke="#999" strokeWidth="0.4" />
    <circle cx="72" cy="42" r="1.8" fill="#aaa" />
    <rect x="92" y="62" width="22" height="2" rx="1" fill="#333" />
    <rect x="92" y="68" width="22" height="2" rx="1" fill="#333" />
    <rect x="92" y="74" width="22" height="2" rx="1" fill="#333" />
    <circle cx="100" cy="84" r="3" fill="#1D9E75" />
  </svg>
);

const MiniBoxedTurntable = () => (
  <div className="w-9 h-9 bg-zinc-900 border border-zinc-700 rounded flex items-center justify-center flex-shrink-0 p-0.5">
    <svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
      <g style={{ animation: "spin-vinyl 4s linear infinite", transformOrigin: "40px 40px" }}>
        <circle cx="40" cy="40" r="32" fill="#0a0a0a" stroke="#00897B" strokeWidth="1" />
        <path d="M 40 40 L 40 8 A 32 32 0 0 1 65 24 Z" fill="rgba(0, 137, 123, 0.2)" />
        <circle cx="40" cy="40" r="11" fill="#00897B" />
        <circle cx="40" cy="40" r="2" fill="#0a0a0a" />
      </g>
    </svg>
  </div>
);

const DancingPatrons = () => (
  <svg viewBox="0 0 180 130" xmlns="http://www.w3.org/2000/svg" className="w-full h-full" preserveAspectRatio="xMidYMid meet">
    <g style={{ animation: "patron-dance-1 1.3s ease-in-out infinite", transformOrigin: "30px 120px" }}>
      <circle cx="30" cy="20" r="9" fill="none" stroke="#00897B" strokeWidth="2.5" />
      <line x1="30" y1="29" x2="30" y2="70" stroke="#00897B" strokeWidth="3" strokeLinecap="round" />
      <line x1="30" y1="38" x2="10" y2="22" stroke="#00897B" strokeWidth="3" strokeLinecap="round" />
      <line x1="30" y1="40" x2="48" y2="18" stroke="#00897B" strokeWidth="3" strokeLinecap="round" />
      <line x1="30" y1="70" x2="20" y2="110" stroke="#00897B" strokeWidth="3" strokeLinecap="round" />
      <line x1="30" y1="70" x2="40" y2="110" stroke="#00897B" strokeWidth="3" strokeLinecap="round" />
    </g>
    <g style={{ animation: "patron-dance-2 1.5s ease-in-out infinite", transformOrigin: "90px 120px" }}>
      <circle cx="90" cy="22" r="9" fill="none" stroke="#00897B" strokeWidth="2.5" />
      <line x1="90" y1="31" x2="90" y2="72" stroke="#00897B" strokeWidth="3" strokeLinecap="round" />
      <line x1="90" y1="40" x2="72" y2="24" stroke="#00897B" strokeWidth="3" strokeLinecap="round" />
      <line x1="90" y1="40" x2="108" y2="20" stroke="#00897B" strokeWidth="3" strokeLinecap="round" />
      <line x1="90" y1="72" x2="82" y2="112" stroke="#00897B" strokeWidth="3" strokeLinecap="round" />
      <line x1="90" y1="72" x2="100" y2="112" stroke="#00897B" strokeWidth="3" strokeLinecap="round" />
    </g>
    <g style={{ animation: "patron-dance-3 1.2s ease-in-out infinite", transformOrigin: "150px 120px" }}>
      <circle cx="150" cy="20" r="9" fill="none" stroke="#00897B" strokeWidth="2.5" />
      <line x1="150" y1="29" x2="150" y2="70" stroke="#00897B" strokeWidth="3" strokeLinecap="round" />
      <line x1="150" y1="38" x2="132" y2="18" stroke="#00897B" strokeWidth="3" strokeLinecap="round" />
      <line x1="150" y1="40" x2="170" y2="24" stroke="#00897B" strokeWidth="3" strokeLinecap="round" />
      <line x1="150" y1="70" x2="140" y2="110" stroke="#00897B" strokeWidth="3" strokeLinecap="round" />
      <line x1="150" y1="70" x2="160" y2="110" stroke="#00897B" strokeWidth="3" strokeLinecap="round" />
    </g>
  </svg>
);

const StickFigureDJ = () => (
  <svg viewBox="0 0 180 130" xmlns="http://www.w3.org/2000/svg" className="w-full h-full" preserveAspectRatio="xMidYMid meet">
    <g style={{ animation: "dj-bob 1.6s ease-in-out infinite" }}>
      <circle cx="90" cy="28" r="10" fill="none" stroke="#00897B" strokeWidth="2.5" />
      <path d="M 80 28 Q 82 16 90 16 Q 98 16 100 28" fill="none" stroke="#00897B" strokeWidth="2" />
      <line x1="90" y1="38" x2="90" y2="68" stroke="#00897B" strokeWidth="3" strokeLinecap="round" />
      <line x1="90" y1="46" x2="60" y2="72" stroke="#00897B" strokeWidth="3" strokeLinecap="round" />
      <line x1="90" y1="46" x2="120" y2="72" stroke="#00897B" strokeWidth="3" strokeLinecap="round" />
    </g>
    <rect x="20" y="80" width="140" height="36" rx="3" fill="#1a1a1a" stroke="#00897B" strokeWidth="1" />
    <g style={{ animation: "spin-vinyl 4s linear infinite", transformOrigin: "45px 98px" }}>
      <circle cx="45" cy="98" r="12" fill="#0a0a0a" stroke="#00897B" strokeWidth="0.8" />
      <path d="M 45 98 L 45 86 A 12 12 0 0 1 56 94 Z" fill="rgba(0, 137, 123, 0.25)" />
      <circle cx="45" cy="98" r="4" fill="#00897B" />
      <circle cx="45" cy="98" r="0.8" fill="#0a0a0a" />
    </g>
    <rect x="78" y="88" width="24" height="22" rx="2" fill="#222" stroke="#444" strokeWidth="0.5" />
    <circle cx="84" cy="94" r="1" fill="#1D9E75" />
    <circle cx="90" cy="94" r="1" fill="#FAC775" />
    <circle cx="96" cy="94" r="1" fill="#666" />
    <line x1="82" y1="100" x2="86" y2="100" stroke="#00897B" strokeWidth="0.6" />
    <line x1="88" y1="100" x2="92" y2="100" stroke="#00897B" strokeWidth="0.6" />
    <line x1="94" y1="100" x2="98" y2="100" stroke="#00897B" strokeWidth="0.6" />
    <g style={{ animation: "spin-vinyl 4.5s linear infinite", transformOrigin: "135px 98px" }}>
      <circle cx="135" cy="98" r="12" fill="#0a0a0a" stroke="#00897B" strokeWidth="0.8" />
      <path d="M 135 98 L 135 86 A 12 12 0 0 1 146 94 Z" fill="rgba(0, 137, 123, 0.25)" />
      <circle cx="135" cy="98" r="4" fill="#00897B" />
      <circle cx="135" cy="98" r="0.8" fill="#0a0a0a" />
    </g>
  </svg>
);

function calcDistanceMi(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 3958.8;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export default function LandingPage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [searching, setSearching] = useState(false);
  const [nearbyDJ, setNearbyDJ] = useState<SearchResult | null>(null);
  const [geoTried, setGeoTried] = useState(false);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [showTipModal, setShowTipModal] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function findNearest() {
      try {
        let patronLat: number | null = null;
        let patronLng: number | null = null;
        try {
          const res = await fetch("https://ipwho.is/");
          const json = await res.json();
          if (json.success && json.latitude && json.longitude) {
            patronLat = json.latitude;
            patronLng = json.longitude;
          }
        } catch {}

        const { data } = await supabase
          .from("djs")
          .select("id, stage_name, url_slug, is_live, current_venue, latitude, longitude")
          .eq("is_live", true);

        if (!data || data.length === 0) {
          setGeoTried(true);
          return;
        }

        if (patronLat !== null && patronLng !== null) {
          const withDistance: SearchResult[] = data
            .filter((d) => d.latitude !== null && d.longitude !== null)
            .map((d) => ({
              ...d,
              distance_mi: calcDistanceMi(patronLat!, patronLng!, d.latitude!, d.longitude!),
            }))
            .sort((a, b) => (a.distance_mi || 0) - (b.distance_mi || 0));

          if (withDistance.length > 0 && (withDistance[0].distance_mi || 0) < 50) {
            setNearbyDJ(withDistance[0]);
          } else if (data.length > 0) {
            setNearbyDJ(data[0] as SearchResult);
          }
        } else {
          setNearbyDJ(data[0] as SearchResult);
        }
      } catch {}
      setGeoTried(true);
    }
    findNearest();
  }, []);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }
    const timeoutId = setTimeout(async () => {
      setSearching(true);
      const cleanQuery = query.trim();
      const filter = "stage_name.ilike.%" + cleanQuery + "%,url_slug.ilike.%" + cleanQuery + "%,current_venue.ilike.%" + cleanQuery + "%";
      const { data } = await supabase
        .from("djs")
        .select("id, stage_name, url_slug, is_live, current_venue, latitude, longitude")
        .eq("is_live", true)
        .or(filter)
        .limit(5);
      setResults((data || []) as SearchResult[]);
      setSearching(false);
      setShowDropdown(true);
    }, 200);
    return () => clearTimeout(timeoutId);
  }, [query]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleGo = () => {
    const trimmed = query.trim().toLowerCase().replace(/^@/, "");
    if (trimmed) {
      window.location.href = "/dj/" + trimmed;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (results.length > 0) {
        window.location.href = "/dj/" + results[0].url_slug;
      } else {
        handleGo();
      }
    }
  };

  const formatDistance = (mi?: number) => {
    if (mi === undefined) return "";
    if (mi < 0.1) return "right here";
    if (mi < 10) return mi.toFixed(1) + " mi away";
    return Math.round(mi) + " mi away";
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col">
      <style>{`
        @keyframes spin-vinyl { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes patron-dance-1 { 0%, 100% { transform: translateY(0) rotate(-1deg); } 50% { transform: translateY(-4px) rotate(1deg); } }
        @keyframes patron-dance-2 { 0%, 100% { transform: translateY(-3px) rotate(1.5deg); } 50% { transform: translateY(0) rotate(-1.5deg); } }
        @keyframes patron-dance-3 { 0%, 100% { transform: translateY(-1px) rotate(-2deg); } 50% { transform: translateY(-5px) rotate(2deg); } }
        @keyframes dj-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-2px); } }
      `}</style>

      <header className="border-b border-white/5 px-6 py-4">
        <div className="flex justify-between items-center max-w-5xl mx-auto">
          <span className="text-xs font-bold tracking-[0.3em] text-white">T·M·D</span>
          <div className="flex gap-5 items-center text-xs text-gray-500">
            <Link href="/signup" className="hover:text-white transition hidden sm:inline">For DJs</Link>
            <Link href="/signin" className="text-white underline hover:no-underline">Sign in</Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <div className="max-w-3xl mx-auto px-6 pt-12 sm:pt-16 pb-6 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full mb-6" style={{ background: "rgba(0, 137, 123, 0.1)", border: "1px solid rgba(0, 137, 123, 0.35)" }}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: "#00897B" }} />
            <span className="text-[10px] sm:text-xs font-medium tracking-[0.25em] uppercase" style={{ color: "#00897B" }}>Go DJ</span>
          </div>
          <h1 className="text-white text-4xl sm:text-6xl font-semibold tracking-tight leading-none mb-4 sm:mb-6">
            That&apos;s My DJ.
          </h1>
          <p className="text-sm sm:text-lg text-gray-400 leading-relaxed max-w-md mx-auto">
            Request a song. Tip the DJ. Keep the party going.
          </p>
        </div>

        <div className="max-w-3xl mx-auto px-6 pb-8">
          <div ref={containerRef} className="rounded-lg relative" style={{ background: "linear-gradient(180deg, rgba(0, 137, 123, 0.08) 0%, rgba(0, 137, 123, 0.03) 100%)", border: "1px solid rgba(0, 137, 123, 0.3)" }}>

            {nearbyDJ && !showDropdown ? (
              <div className="p-5 sm:p-6">
                <Link href={"/dj/" + nearbyDJ.url_slug} className="flex items-start gap-3 mb-4 hover:opacity-80 transition">
                  <div className="w-14 h-12 sm:w-20 sm:h-16 rounded p-1.5 flex-shrink-0" style={{ background: "rgba(0, 137, 123, 0.1)", border: "1px solid rgba(0, 137, 123, 0.25)" }}>
                    <FullTurntable />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: "#00897B" }} />
                      <span className="text-[10px] tracking-[0.25em] uppercase font-medium truncate" style={{ color: "#00897B" }}>
                        {nearbyDJ.current_venue ? "Live at " + nearbyDJ.current_venue : "Live now"}
                        {nearbyDJ.distance_mi !== undefined && nearbyDJ.distance_mi < 50 ? " · " + formatDistance(nearbyDJ.distance_mi) : ""}
                      </span>
                    </div>
                    <h2 className="text-lg sm:text-xl font-semibold text-white truncate">{nearbyDJ.stage_name}</h2>
                    <p className="text-xs truncate" style={{ color: "rgba(0, 137, 123, 0.7)" }}>@{nearbyDJ.url_slug} →</p>
                  </div>
                </Link>

                <div className="grid grid-cols-2 gap-2 mb-3">
                  <button
                    onClick={() => setShowRequestModal(true)}
                    className="text-white px-4 py-3.5 rounded font-semibold tracking-wider text-xs transition flex items-center justify-center gap-2"
                    style={{ background: "#00897B" }}
                  >
                    <span>🎵</span>
                    REQUEST SONG
                  </button>
                  <button
                    onClick={() => setShowTipModal(true)}
                    className="bg-transparent text-white px-4 py-3.5 rounded font-semibold tracking-wider text-xs transition flex items-center justify-center gap-2"
                    style={{ border: "1px solid rgba(0, 137, 123, 0.5)" }}
                  >
                    <span>♡</span>
                    TIP
                    <span>$</span>
                  </button>
                </div>

                <button
                  onClick={() => setShowDropdown(true)}
                  className="text-xs transition w-full text-center py-1"
                  style={{ color: "rgba(0, 137, 123, 0.7)" }}
                >
                  Somewhere else? Search →
                </button>
              </div>
            ) : (
              <div className="p-5 sm:p-6">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded p-1 flex-shrink-0" style={{ background: "rgba(0, 137, 123, 0.1)", border: "1px solid rgba(0, 137, 123, 0.25)" }}>
                    <FullTurntable />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h2 className="text-base sm:text-lg font-semibold text-white">Find your DJ</h2>
                    <p className="text-[10px] sm:text-xs truncate" style={{ color: "rgba(0, 137, 123, 0.65)" }}>Search by DJ, venue, or city</p>
                  </div>
                </div>

                <div className="relative">
                  <div className="bg-zinc-950 rounded flex items-center overflow-hidden mb-2" style={{ border: "1px solid rgba(0, 137, 123, 0.3)" }}>
                    <span className="pl-3 pr-1" style={{ color: "rgba(0, 137, 123, 0.45)" }}>🔍</span>
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onFocus={() => query.length >= 2 && setShowDropdown(true)}
                      onKeyDown={handleKeyDown}
                      placeholder="DJ name, venue, or city…"
                      autoComplete="off"
                      style={{ color: "white" }}
                      className="flex-1 bg-transparent px-2 py-3 text-sm focus:outline-none w-full"
                    />
                    <button
                      onClick={handleGo}
                      className="text-white px-4 py-3 font-semibold tracking-wider text-xs transition whitespace-nowrap m-0.5 rounded"
                      style={{ background: "#00897B" }}
                    >
                      GO
                    </button>
                  </div>

                  {showDropdown && query.trim().length >= 2 ? (
                    <div className="bg-zinc-900 rounded-lg shadow-2xl overflow-hidden" style={{ border: "1px solid rgba(0, 137, 123, 0.5)", boxShadow: "0 20px 40px rgba(0, 0, 0, 0.8)" }}>
                      {searching && results.length === 0 ? (
                        <div className="px-4 py-3 text-sm text-gray-400">Searching live DJs...</div>
                      ) : results.length === 0 ? (
                        <div className="px-4 py-3 text-sm text-gray-400">No live DJs match. Press GO to go to that handle anyway.</div>
                      ) : (
                        <ul className="list-none m-0 p-0">
                          {results.map(function (dj) {
                            const href = "/dj/" + dj.url_slug;
                            const subtitle = dj.current_venue ? "@" + dj.url_slug + " · " + dj.current_venue : "@" + dj.url_slug;
                            return (
                              <li key={dj.id}>
                                <Link href={href} className="block px-3 py-3 border-b border-zinc-800 last:border-b-0 transition" style={{ }}>
                                  <div className="flex items-center gap-3">
                                    <MiniBoxedTurntable />
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-2">
                                        <span className="text-sm font-semibold text-white truncate">{dj.stage_name}</span>
                                        <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: "rgba(0, 137, 123, 0.2)" }}>
                                          <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "#00897B" }} />
                                          <span className="text-[9px] uppercase tracking-wider font-bold" style={{ color: "#00897B" }}>Live</span>
                                        </span>
                                      </div>
                                      <p className="text-xs text-gray-400 truncate">{subtitle}</p>
                                    </div>
                                    <span className="text-gray-500 ml-1">→</span>
                                  </div>
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  ) : null}
                </div>

                {nearbyDJ && (
                  <button
                    onClick={() => { setShowDropdown(false); setQuery(""); }}
                    className="text-xs transition w-full text-center py-1 mt-2"
                    style={{ color: "rgba(0, 137, 123, 0.7)" }}
                  >
                    ← Back to live nearby
                  </button>
                )}
              </div>
            )}

          </div>
          {!geoTried && (
            <p className="text-center text-xs text-gray-600 mt-2">Looking for live DJs nearby...</p>
          )}
        </div>

        <div className="max-w-3xl mx-auto px-6 pb-16">
          <div className="text-center mb-6">
            <p className="text-white text-lg font-semibold mb-2">Get the App</p>
            <div className="flex justify-center gap-24 sm:gap-32">
              <span className="text-2xl leading-none" style={{ color: "#00897B" }}>↙</span>
              <span className="text-2xl leading-none" style={{ color: "#00897B" }}>↘</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Link href="/signup" className="block bg-zinc-900/70 border border-white/5 rounded-lg p-4 sm:p-5 hover:border-white/20 transition">
              <div className="h-24 sm:h-32 flex items-end justify-center mb-3">
                <DancingPatrons />
              </div>
              <p className="text-[10px] tracking-[0.3em] uppercase text-gray-500 font-bold mb-3 text-center">Patrons</p>
              <ul className="list-none p-0 m-0 space-y-1.5 text-center">
                <li className="text-white text-xs">Request songs live</li>
                <li className="text-white text-xs">Tip the DJ</li>
                <li className="text-xs font-medium" style={{ color: "#00897B" }}>Life of the party</li>
              </ul>
            </Link>

            <Link href="/signup" className="block bg-zinc-900/70 border border-white/5 rounded-lg p-4 sm:p-5 hover:border-white/20 transition">
              <div className="h-24 sm:h-32 flex items-end justify-center mb-3">
                <StickFigureDJ />
              </div>
              <p className="text-[10px] tracking-[0.3em] uppercase text-gray-500 font-bold mb-3 text-center">DJs</p>
              <ul className="list-none p-0 m-0 space-y-1.5 text-center">
                <li className="text-white text-xs">Song requests live</li>
                <li className="text-white text-xs">Receive tips</li>
                <li className="text-xs font-medium" style={{ color: "#00897B" }}>Connect with the crowd</li>
              </ul>
            </Link>
          </div>
        </div>
      </main>

      <footer className="border-t border-white/5 px-6 py-4">
        <div className="flex justify-between items-center max-w-5xl mx-auto text-[10px] text-gray-600">
          <span>© 2026 That&apos;s My DJ</span>
          <span>v1.0 — Beta</span>
        </div>
      </footer>

      {showRequestModal && nearbyDJ && (
        <RequestModal
          djId={nearbyDJ.id}
          djName={nearbyDJ.stage_name}
          djSlug={nearbyDJ.url_slug}
          startAtTip={false}
          onClose={() => setShowRequestModal(false)}
        />
      )}

      {showTipModal && nearbyDJ && (
        <TipModal djSlug={nearbyDJ.url_slug}
          djId={nearbyDJ.id}
          djName={nearbyDJ.stage_name}
          onClose={() => setShowTipModal(false)}
        />
      )}
    </div>
  );
}

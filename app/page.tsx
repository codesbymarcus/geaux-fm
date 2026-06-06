"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { supabase } from "./lib/supabase";

type SearchResult = {
  id: string;
  stage_name: string;
  url_slug: string;
  is_live: boolean;
  current_venue: string | null;
};

const FullTurntable = () => (
  <svg viewBox="0 0 120 100" xmlns="http://www.w3.org/2000/svg" className="w-full h-full" preserveAspectRatio="xMidYMid meet">
    <rect x="2" y="2" width="116" height="96" rx="4" fill="#2a2a2a" stroke="#444" strokeWidth="0.5" />
    <rect x="6" y="6" width="108" height="88" rx="2" fill="#0a0a0a" />
    <circle cx="50" cy="50" r="3" fill="#444" />
    <circle cx="50" cy="50" r="1.5" fill="#666" />
    <g style={{ animation: "spin-vinyl 4s linear infinite", transformOrigin: "50px 50px" }}>
      <circle cx="50" cy="50" r="36" fill="#0a0a0a" stroke="#5DCAA5" strokeWidth="0.6" />
      <circle cx="50" cy="50" r="32" fill="none" stroke="#1a4a30" strokeWidth="0.3" />
      <circle cx="50" cy="50" r="26" fill="none" stroke="#1a4a30" strokeWidth="0.3" />
      <circle cx="50" cy="50" r="20" fill="none" stroke="#1a4a30" strokeWidth="0.3" />
      <path d="M 50 50 L 50 14 A 36 36 0 0 1 80 35 Z" fill="rgba(93, 202, 165, 0.18)" />
      <circle cx="50" cy="50" r="12" fill="#5DCAA5" />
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
  <div className="w-11 h-11 bg-zinc-900 border border-zinc-700 rounded flex items-center justify-center flex-shrink-0 p-1">
    <svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
      <g style={{ animation: "spin-vinyl 4s linear infinite", transformOrigin: "40px 40px" }}>
        <circle cx="40" cy="40" r="32" fill="#0a0a0a" stroke="#5DCAA5" strokeWidth="1" />
        <circle cx="40" cy="40" r="26" fill="none" stroke="#1a4a30" strokeWidth="0.4" />
        <circle cx="40" cy="40" r="20" fill="none" stroke="#1a4a30" strokeWidth="0.4" />
        <path d="M 40 40 L 40 8 A 32 32 0 0 1 65 24 Z" fill="rgba(93, 202, 165, 0.2)" />
        <circle cx="40" cy="40" r="11" fill="#5DCAA5" />
        <circle cx="40" cy="40" r="2" fill="#0a0a0a" />
      </g>
    </svg>
  </div>
);

const StaticTurntable = ({ size = 28, color = "#aaaaaa" }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <circle cx="40" cy="40" r="32" fill="#0a0a0a" stroke={color} strokeWidth="1.5" />
    <circle cx="40" cy="40" r="26" fill="none" stroke="#333" strokeWidth="0.4" />
    <circle cx="40" cy="40" r="20" fill="none" stroke="#333" strokeWidth="0.4" />
    <circle cx="40" cy="40" r="12" fill={color} />
    <circle cx="40" cy="40" r="2" fill="#0a0a0a" />
    <line x1="65" y1="15" x2="48" y2="32" stroke={color} strokeWidth="2" strokeLinecap="round" />
    <circle cx="65" cy="15" r="2.5" fill={color} />
  </svg>
);

export default function LandingPage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [searching, setSearching] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }
    const timeoutId = setTimeout(async () => {
      setSearching(true);
      const cleanQuery = query.trim();
      const filter = "stage_name.ilike.%" + cleanQuery + "%,url_slug.ilike.%" + cleanQuery + "%";
      const { data } = await supabase
        .from("djs")
        .select("id, stage_name, url_slug, is_live, current_venue")
        .eq("is_live", true)
        .or(filter)
        .limit(5);
      setResults(data || []);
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

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col">
      <style>{`
        @keyframes spin-vinyl {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>

      <header className="border-b border-white/5 px-8 py-4">
        <div className="flex justify-between items-center max-w-5xl mx-auto">
          <span className="text-xs font-bold tracking-[0.3em] text-white">T·M·D</span>
          <div className="flex gap-5 items-center text-xs text-gray-500">
            <Link href="/signup" className="hover:text-white transition">For DJs</Link>
            <span className="hover:text-white transition cursor-pointer">For venues</span>
            <Link href="/signin" className="text-white underline hover:no-underline">Sign in</Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <div className="max-w-3xl mx-auto px-8 pt-16 pb-8">
          <p className="text-green-400 text-2xl md:text-3xl font-normal tracking-tight mb-1">Go DJ.</p>
          <h1 className="text-white text-5xl md:text-6xl font-semibold tracking-tight leading-none mb-7">
            That&apos;s My DJ.
          </h1>
          <p className="text-base md:text-lg text-gray-400 leading-relaxed max-w-lg">
            Request a song. Tip the DJ. Keep the party going.
          </p>
        </div>

        <div className="max-w-3xl mx-auto px-8 pb-8">
          <div ref={containerRef} className="bg-gradient-to-b from-green-950/30 to-green-950/10 border border-green-500/25 rounded-lg relative">
            <div className="flex items-stretch">
              <div className="w-28 bg-green-950/40 flex items-center justify-center border-r border-green-500/20 rounded-l-lg p-3">
                <FullTurntable />
              </div>
              <div className="flex-1 p-6">
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                  <span className="text-[10px] tracking-[0.3em] uppercase text-green-400 font-medium">At a gig right now?</span>
                </div>
                <h2 className="text-xl font-medium mb-1 text-white">Find your DJ →</h2>
                <p className="text-xs text-green-200/70 mb-4">Type their handle or scan their QR code at the venue.</p>
                <div className="flex gap-2">
                  <div className="flex-1 relative">
                    <div className="bg-zinc-950 border border-green-500/30 rounded flex items-center overflow-hidden">
                      <span className="px-3 py-3 text-sm text-green-200/50 border-r border-green-500/20 whitespace-nowrap">godj.app/dj/</span>
                      <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onFocus={() => query.length >= 2 && setShowDropdown(true)}
                        onKeyDown={handleKeyDown}
                        placeholder="djhandle"
                        autoComplete="off"
                        style={{ color: "white" }}
                        className="flex-1 bg-transparent px-3 py-3 text-sm focus:outline-none w-full"
                      />
                    </div>
                    {showDropdown && query.trim().length >= 2 ? (
                      <div className="absolute top-full left-0 right-0 mt-2 bg-zinc-900 border border-green-500/40 rounded-lg shadow-2xl z-50 overflow-hidden" style={{ boxShadow: "0 20px 40px rgba(0, 0, 0, 0.8)" }}>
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
                                  <Link href={href} className="block px-4 py-3 hover:bg-green-500/15 border-b border-zinc-800 last:border-b-0 transition">
                                    <div className="flex items-center gap-3">
                                      <MiniBoxedTurntable />
                                      <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2">
                                          <span className="text-sm font-semibold text-white truncate">{dj.stage_name}</span>
                                          <span className="flex items-center gap-1 px-2 py-0.5 bg-green-500/20 rounded-full flex-shrink-0">
                                            <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
                                            <span className="text-[9px] uppercase tracking-wider text-green-400 font-bold">Live</span>
                                          </span>
                                        </div>
                                        <p className="text-xs text-gray-400 truncate">{subtitle}</p>
                                      </div>
                                      <span className="text-gray-500 ml-2">→</span>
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
                  <button onClick={handleGo} className="bg-green-600 hover:bg-green-500 text-white px-6 rounded font-medium tracking-wider text-xs transition whitespace-nowrap">
                    GO →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-3xl mx-auto px-8 pb-16">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Link href="/signup" className="block bg-zinc-900/70 border border-white/5 rounded-lg overflow-hidden hover:border-white/20 transition">
              <div className="flex items-stretch">
                <div className="w-14 bg-zinc-900 flex items-center justify-center border-r border-white/5">
                  <span className="text-xl text-gray-400">♡</span>
                </div>
                <div className="flex-1 p-4">
                  <p className="text-[9px] tracking-[0.3em] uppercase text-gray-500 font-medium mb-1">Music lovers</p>
                  <p className="text-sm font-medium mb-0.5">Follow your DJs</p>
                  <p className="text-xs text-gray-500 leading-snug">Mixes. Gigs. Notifications.</p>
                </div>
              </div>
            </Link>
            <Link href="/signup" className="block bg-zinc-900/70 border border-white/5 rounded-lg overflow-hidden hover:border-white/20 transition">
              <div className="flex items-stretch">
                <div className="w-14 bg-zinc-900 flex items-center justify-center border-r border-white/5">
                  <StaticTurntable size={28} color="#aaaaaa" />
                </div>
                <div className="flex-1 p-4">
                  <p className="text-[9px] tracking-[0.3em] uppercase text-gray-500 font-medium mb-1">DJs</p>
                  <p className="text-sm font-medium mb-0.5">Get paid</p>
                  <p className="text-xs text-gray-500 leading-snug">Tips. Requests. Following.</p>
                </div>
              </div>
            </Link>
          </div>
        </div>
      </main>

      <footer className="border-t border-white/5 px-8 py-4">
        <div className="flex justify-between items-center max-w-5xl mx-auto text-[10px] text-gray-600">
          <span>© 2026 That&apos;s My DJ · For the moment.</span>
          <span>v1.0 — Beta</span>
        </div>
      </footer>
    </div>
  );
}

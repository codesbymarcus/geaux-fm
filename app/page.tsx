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
          <div className="border-l-2 border-green-500 pl-3 mb-7">
            <p className="text-[10px] tracking-[0.3em] uppercase text-green-400 font-medium leading-relaxed">
              No app. No login.<br />
              Just the music.
            </p>
          </div>
          <h1 className="text-6xl md:text-7xl font-light tracking-tight leading-[0.9] mb-7">
            That&apos;s My<br />
            <em className="font-normal not-italic">DJ.</em>
          </h1>
          <p className="text-lg text-gray-400 leading-relaxed max-w-lg mb-10">
            Walk in. Hear the set. Request a song. Tip the DJ. All from your phone in the dark — the way nightlife was meant to feel.
          </p>
        </div>

        <div className="max-w-3xl mx-auto px-8 pb-8">
          <div ref={containerRef} className="bg-gradient-to-b from-green-950/30 to-green-950/10 border border-green-500/25 rounded-lg overflow-hidden relative">
            <div className="flex items-stretch">
              <div className="w-20 bg-green-950/40 flex items-center justify-center border-r border-green-500/20">
                <span className="text-3xl text-green-400">♪</span>
              </div>
              <div className="flex-1 p-6">
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                  <span className="text-[10px] tracking-[0.3em] uppercase text-green-400 font-medium">At a gig right now?</span>
                </div>
                <h2 className="text-xl font-medium mb-1">Find your DJ →</h2>
                <p className="text-xs text-green-200/70 mb-4">Type their handle or scan their QR code at the venue.</p>
                <div className="flex gap-2">
                  <div className="flex-1 relative">
                    <div className="bg-zinc-950 border border-green-500/30 rounded flex items-center overflow-hidden">
                      <span className="px-3 py-3 text-sm text-green-200/40 border-r border-green-500/20">godj.app/dj/</span>
                      <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onFocus={() => query.length >= 2 && setShowDropdown(true)}
                        onKeyDown={handleKeyDown}
                        placeholder="djhandle"
                        className="flex-1 bg-transparent px-3 py-3 text-sm text-white placeholder-green-200/30 focus:outline-none"
                      />
                    </div>
                    {showDropdown && query.trim().length >= 2 ? (
                      <div className="absolute top-full left-0 right-0 mt-1 bg-zinc-900 border border-green-500/30 rounded shadow-2xl z-50 overflow-hidden">
                        {searching && results.length === 0 ? (
                          <div className="px-4 py-3 text-xs text-gray-500">Searching...</div>
                        ) : results.length === 0 ? (
                          <div className="px-4 py-3 text-xs text-gray-500">No DJ found. Press GO to try anyway.</div>
                        ) : (
                          <ul className="list-none m-0 p-0">
                            {results.map(function (dj) {
                              const href = "/dj/" + dj.url_slug;
                              const subtitle = dj.is_live && dj.current_venue ? "@" + dj.url_slug + " · " + dj.current_venue : "@" + dj.url_slug;
                              return (
                                <li key={dj.id}>
                                  <Link href={href} className="block px-4 py-3 hover:bg-green-500/10 border-b border-zinc-800 transition">
                                    <div className="flex items-center justify-between">
                                      <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2">
                                          <span className="text-sm font-medium text-white truncate">{dj.stage_name}</span>
                                          {dj.is_live ? (
                                            <span className="flex items-center gap-1 px-2 py-0.5 bg-green-500/20 rounded-full">
                                              <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
                                              <span className="text-[9px] uppercase tracking-wider text-green-400 font-bold">Live</span>
                                            </span>
                                          ) : null}
                                        </div>
                                        <p className="text-xs text-gray-500 truncate">{subtitle}</p>
                                      </div>
                                      <span className="text-gray-600 ml-2">→</span>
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
                  <button onClick={handleGo} className="bg-green-600 hover:bg-green-500 text-white px-6 rounded font-medium tracking-wider text-xs transition">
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
                  <span className="text-xl text-gray-400">◉</span>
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

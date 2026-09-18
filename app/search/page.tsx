"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";

const BRAND = "#0097A7";

export default function SearchPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<"all" | "live">("all");
  const [featured, setFeatured] = useState<any[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Load featured/live DJs on mount
    supabase.from("djs").select("id,stage_name,url_slug,avatar_url,current_venue,now_playing,is_live,genres")
      .limit(50)
      .then(({ data }) => { if (data) setFeatured([...data].sort((a,b) => (b.is_live ? 1 : 0) - (a.is_live ? 1 : 0))); });
    setTimeout(() => inputRef.current?.focus(), 300);
  }, []);

  useEffect(() => {
    if (!query.trim()) { setResults([]); return; }
    const t = setTimeout(async () => {
      setLoading(true);
      let q = supabase.from("djs").select("id,stage_name,url_slug,avatar_url,current_venue,now_playing,is_live,genres");
      if (filter === "live") q = q.eq("is_live", true);
      const { data } = await q.or(
        "stage_name.ilike.%" + query + "%,current_venue.ilike.%" + query + "%,url_slug.ilike.%" + query + "%"
      ).limit(50);
      setResults(data || []);
      setLoading(false);
    }, 200);
    return () => clearTimeout(t);
  }, [query, filter]);

  const displayList = query.trim() ? results : [];

  return (
    <div className="min-h-screen bg-black text-white" style={{ fontFamily: "Space Grotesk, sans-serif", paddingBottom: "50px" }}>
      {/* Search Header */}
      <div className="px-5 pt-14 pb-4" style={{ background: "#000" }}>
        <div className="flex items-center justify-between mb-4"><p className="text-2xl font-black">Find a DJ</p><button onClick={() => router.back()} className="w-8 h-8 flex items-center justify-center rounded-full" style={{ background: "rgba(255,255,255,0.08)" }}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button></div>
        <div className="relative flex items-center">
          <svg className="absolute left-4" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="DJ name or venue..."
            className="w-full rounded-xl font-black text-sm focus:outline-none"
            style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", padding: "12px 16px 12px 44px", color: "white", caretColor: BRAND }}
          />
          {query && <button onClick={() => setQuery("")} className="absolute right-4 text-gray-500 hover:text-white text-xl">×</button>}
        </div>

        {/* Filter tabs */}
        <div className="flex gap-2 mt-3">
          {(["all", "live"] as const).map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className="px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-widest transition"
              style={{ background: filter === f ? BRAND : "rgba(255,255,255,0.06)", color: filter === f ? "white" : "#6B7280" }}>
              {f === "live" ? "🔴 Live Now" : "All DJs"}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      <div className="px-5">
        {false && featured.length > 0 && (
          <p className="text-xs font-black uppercase tracking-widest text-gray-600 mb-3">
            {filter === "live" ? "Live Right Now" : "All DJs"}
          </p>
        )}
        {loading && (
          <div className="flex justify-center py-12">
            <div className="w-6 h-6 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: BRAND, borderTopColor: "transparent" }} />
          </div>
        )}
        {!loading && query.trim() && results.length === 0 && (
          <div className="text-center py-16">
            <p className="text-4xl mb-3">🎧</p>
            <p className="font-black text-white mb-1">No DJs found</p>
            <p className="text-sm text-gray-500">Try searching by name or venue</p>
          </div>
        )}
        <div className="space-y-3">
          {displayList.map(dj => (
            <a key={dj.id} href={"/dj/" + dj.url_slug}
              className="flex items-center gap-4 p-4 rounded-2xl transition hover:opacity-80"
              style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)" }}>
              <div className="relative flex-shrink-0">
                {dj.avatar_url
                  ? <img src={dj.avatar_url} alt={dj.stage_name} className="w-14 h-14 rounded-xl object-cover" />
                  : <div className="w-14 h-14 rounded-xl flex items-center justify-center text-xl font-black" style={{ background: "rgba(0,151,167,0.2)", color: BRAND }}>{dj.stage_name.charAt(0)}</div>}
                {dj.is_live && <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-black" style={{ background: "#ef4444" }} />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-black text-white truncate">{dj.stage_name}</p>
                  {dj.is_live
                    ? <span className="text-xs font-black flex-shrink-0" style={{ color: "#ef4444" }}>● LIVE</span>
                    : <span className="text-xs text-gray-600 flex-shrink-0">Off Stage</span>}
                </div>
                {dj.current_venue && <p className="text-xs text-gray-500 truncate">{dj.is_live ? "Live at " : ""}{dj.current_venue}</p>}
                {dj.now_playing && <p className="text-xs truncate mt-0.5" style={{ color: BRAND }}>♪ {dj.now_playing}</p>}
                {dj.genres?.length > 0 && <p className="text-xs text-gray-600 truncate mt-0.5">{dj.genres.slice(0,3).join(" · ")}</p>}
              </div>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#4B5563" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </a>
          ))}
        </div>
      </div>

      {/* Bottom Nav */}
      <div className="fixed bottom-0 left-0 right-0 z-50">
        <div className="flex items-center justify-around w-full px-2 py-2" style={{ background: "transparent", borderTop: "none", backdropFilter: "blur(24px)", WebkitBackdropFilter: "blur(24px)" }}>
          <a href="/patron-home" className="flex flex-col items-center gap-0 px-3 py-0.5 rounded-lg transition hover:opacity-80">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
              <polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
            <span className="text-xs font-black text-white" style={{ fontSize: "9px", letterSpacing: ".1em" }}>HOME</span>
          </a>
          <a href="/search" className="flex flex-col items-center gap-0 px-3 py-0.5 rounded-lg transition hover:opacity-80">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0097A7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <span className="text-xs font-black" style={{ fontSize: "9px", letterSpacing: ".1em", color: "#0097A7" }}>SEARCH</span>
          </a>
          <a href="/patron-dashboard" className="flex flex-col items-center gap-0 px-3 py-0.5 rounded-lg transition hover:opacity-80">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
            <span className="text-xs font-black text-white" style={{ fontSize: "9px", letterSpacing: ".1em" }}>MY PORTAL</span>
          </a>
        </div>
      </div>
    </div>
  );
}

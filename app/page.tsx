"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { supabase } from "./lib/supabase";
import RequestSongButton from "./dj/[stage_name]/RequestSongButton";
import TipModal from "./dj/[stage_name]/TipModal";

type SearchResult = {
  id: string;
  stage_name: string;
  url_slug: string;
  is_live: boolean;
  current_venue: string | null;
  latitude: number | null;
  longitude: number | null;
  avatar_url?: string | null;
  now_playing?: string | null;
  distance_mi?: number;
};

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
  const [authedUser, setAuthedUser] = useState<any>(null);
  const [userRole, setUserRole] = useState<"dj" | "patron" | null>(null);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [searching, setSearching] = useState(false);
  const [nearbyDJ, setNearbyDJ] = useState<SearchResult | null>(null);
  const [geoTried, setGeoTried] = useState(false);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [showTipModal, setShowTipModal] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      setAuthedUser(user);
      const { data: dj } = await supabase.from("djs").select("id").eq("id", user.id).single();
      if (dj) { setUserRole("dj"); return; }
      const { data: patron } = await supabase.from("patrons").select("id").eq("id", user.id).single();
      if (patron) setUserRole("patron");
    });
  }, []);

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
          .select("id, stage_name, url_slug, is_live, current_venue, latitude, longitude, avatar_url, now_playing")
          .eq("is_live", true);

        if (!data || data.length === 0) { setGeoTried(true); return; }

        if (patronLat !== null && patronLng !== null) {
          const withDistance: SearchResult[] = data
            .filter((d) => d.latitude !== null && d.longitude !== null)
            .map((d) => ({ ...d, distance_mi: calcDistanceMi(patronLat!, patronLng!, d.latitude!, d.longitude!) }))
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
    if (query.trim().length < 2) { setResults([]); return; }
    const timeoutId = setTimeout(async () => {
      setSearching(true);
      const cleanQuery = query.trim();
      const filter = "stage_name.ilike.%" + cleanQuery + "%,url_slug.ilike.%" + cleanQuery + "%,current_venue.ilike.%" + cleanQuery + "%";
      const { data } = await supabase
        .from("djs")
        .select("id, stage_name, url_slug, is_live, current_venue, latitude, longitude, avatar_url, now_playing")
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
    if (trimmed) window.location.href = "/dj/" + trimmed;
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (results.length > 0) window.location.href = "/dj/" + results[0].url_slug;
      else handleGo();
    }
  };

  const formatDistance = (mi?: number) => {
    if (mi === undefined) return "";
    if (mi < 0.1) return "right here";
    if (mi < 10) return mi.toFixed(1) + " mi away";
    return Math.round(mi) + " mi away";
  };

  return (
    <div className="min-h-screen bg-black text-white flex flex-col" >
      <style>{`
        
        @keyframes spin-vinyl { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes pulse-glow { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
        @keyframes float { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-8px); } }
        .glow-teal { box-shadow: 0 0 40px rgba(0, 151, 167, 0.3); }
        .text-glow { text-shadow: 0 0 40px rgba(0, 151, 167, 0.5); }
      `}</style>

      {/* Header */}
      <header className="px-6 py-5 flex justify-between items-center max-w-6xl mx-auto w-full">
        <div className="flex items-center gap-2">
          <span className="text-xs font-black tracking-[0.3em] uppercase text-gray-600">GEAUX<span style={{ color: "#0097A7" }}>.FM</span></span>
        </div>
        <div className="flex items-center gap-2">
          {authedUser ? (
            <div className="flex items-center gap-2">
              <Link href={userRole === "dj" ? "/dashboard" : "/patron-home"} className="flex flex-col items-center gap-0 px-3 py-0.5 rounded-lg transition hover:opacity-80">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                  <polyline points="9 22 9 12 15 12 15 22"/>
                </svg>
                <span className="text-xs font-black" style={{ color: "white" }}>Portal</span>
              </Link>
              <button onClick={async () => { await supabase.auth.signOut(); window.location.href = "/"; }} className="text-xs font-bold tracking-widest uppercase px-3 py-1.5 rounded-full border border-white/20 hover:border-white/60 transition" style={{ color: "#9CA3AF" }}>Sign Out</button>
            </div>
          ) : (
            <>
              <Link href="/signup" className="text-xs font-black tracking-widest uppercase transition" style={{ color: "#0097A7", animation: "pulse-glow 1.5s ease-in-out infinite" }}>Join Now</Link>
              <Link href="/signin" className="text-xs font-bold tracking-widest uppercase px-3 py-1.5 rounded-full border border-white/20 hover:border-white/60 transition">Sign In</Link>
            </>
          )}
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <div className="max-w-6xl mx-auto px-6 pt-16 pb-12">
          <div className="max-w-4xl">


            <h1 className="text-6xl sm:text-8xl font-black tracking-tight leading-none mb-6 uppercase">
              <span style={{ color: "white", letterSpacing: "0.15em" }}>G E A U X.</span>
            </h1>

            <p className="text-lg sm:text-xl text-gray-400 font-medium max-w-lg leading-relaxed">
              Request a song. Tip the DJ.<br />Keep the party going all night.
            </p>
          </div>
        </div>

        {/* DJ Card */}
        <div className="max-w-6xl mx-auto px-6 pb-16">
          <div ref={containerRef} className="max-w-xl">

            {nearbyDJ && !showDropdown ? (
              <div className="rounded-2xl glow-teal" style={{ background: "linear-gradient(135deg, rgba(0,151,167,0.12) 0%, rgba(0,0,0,0.8) 100%)", border: "1px solid rgba(0,151,167,0.35)", overflow: "visible" }}>
                {/* DJ Info */}
                <Link href={"/dj/" + nearbyDJ.url_slug} className="flex items-center gap-4 p-5 pb-4 hover:opacity-80 transition">
                  <div className="flex-shrink-0">
                    {nearbyDJ.avatar_url ? (
                      <img src={nearbyDJ.avatar_url} alt={nearbyDJ.stage_name} className="w-16 h-16 rounded-xl object-cover" />
                    ) : (
                      <div className="w-16 h-16 rounded-xl flex items-center justify-center text-xl font-black" style={{ background: "rgba(0,151,167,0.3)", color: "#0097A7" }}>
                        {nearbyDJ.stage_name.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: "#ef4444", animation: "pulse-glow 1.5s ease-in-out infinite" }} />
                      <span className="text-xs font-bold uppercase tracking-widest truncate text-gray-400">
                        {nearbyDJ.current_venue ? "Live at " + nearbyDJ.current_venue : "Live Now"}
                        {nearbyDJ.distance_mi !== undefined && nearbyDJ.distance_mi < 50 ? " · " + formatDistance(nearbyDJ.distance_mi) : ""}
                      </span>
                    </div>
                    <h2 className="text-xl font-black text-white truncate">{nearbyDJ.stage_name}</h2>
                    <p className="text-xs text-gray-500">@{nearbyDJ.url_slug}</p>
                  </div>
                  <span className="text-gray-600 text-lg">›</span>
                </Link>

                {/* Now Playing */}
                {nearbyDJ.now_playing && (
                  <div className="mx-5 mb-4 px-4 py-2.5 rounded-xl flex items-center gap-3" style={{ background: "rgba(0,151,167,0.1)", border: "1px solid rgba(0,151,167,0.2)" }}>
                    <div className="flex gap-0.5 items-end flex-shrink-0">
                      {[1,2,3,4].map(i => (
                        <div key={i} className="w-0.5 rounded-full" style={{ background: "#0097A7", height: (8 + i * 3) + "px", animation: `pulse-glow ${0.8 + i * 0.15}s ease-in-out infinite` }} />
                      ))}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-gray-500 uppercase tracking-widest">Now Playing</p>
                      <p className="text-sm font-bold text-white truncate">{nearbyDJ.now_playing}</p>
                    </div>
                  </div>
                )}

                {/* Action Bars */}
                <div className="px-4 pb-4 pt-2">
                  <div className="flex gap-2 items-center px-1 mb-1">
                    <p className="flex-[3] text-xs font-black uppercase tracking-widest text-center" style={{ color: "rgba(255,255,255,0.35)" }}>Song Request</p>
                    <p className="flex-[1] text-xs font-black uppercase tracking-widest text-center" style={{ color: "rgba(255,255,255,0.35)" }}>Tip the DJ</p>
                  </div>
                  <div className="flex gap-2">
                    <div className="flex-[3]" onPointerDown={() => {}}>
                      {nearbyDJ && <RequestSongButton djId={nearbyDJ.id} djName={nearbyDJ.stage_name} djSlug={nearbyDJ.url_slug} />}
                    </div>
                    <div className="flex-[1]">
                      {nearbyDJ && (
                        <button
                          onClick={() => setShowTipModal(true)}
                          className="w-full h-11 rounded-xl font-black text-xs tracking-widest uppercase transition"
                          style={{ background: "transparent", border: "1px solid rgba(0,151,167,0.5)", color: "#0097A7" }}
                        >
                          <span style={{ color: "#f87171" }}>♥</span><span style={{ color: "white" }}> TIP </span><span style={{ color: "#0097A7" }}>$</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => setShowDropdown(true)}
                  className="w-full pb-4 text-center text-xs font-medium transition"
                  style={{ color: "rgba(0,151,167,0.6)" }}
                >
                  Different DJ? Search →
                </button>
              </div>
            ) : (
              <div className="rounded-2xl p-5" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)" }}>
                <p className="text-sm font-bold mb-1">No DJs nearby — find yours</p>
                <p className="text-xs text-gray-500 mb-4">Search by name, venue, or city</p>
                <div className="relative">
                  <div className="flex items-center rounded-xl overflow-hidden" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)" }}>
                    <span className="pl-4 text-gray-500">⌕</span>
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onFocus={() => query.length >= 2 && setShowDropdown(true)}
                      onKeyDown={handleKeyDown}
                      placeholder="DJ name, venue, or city…"
                      autoComplete="off"
                      className="flex-1 bg-transparent px-3 py-4 text-sm focus:outline-none text-white placeholder-gray-600"
                    />
                    <button
                      onClick={handleGo}
                      className="m-1.5 px-5 py-2.5 rounded-lg text-white text-xs font-black tracking-widest uppercase"
                      style={{ background: "#0097A7" }}
                    >
                      GO
                    </button>
                  </div>

                  {showDropdown && query.trim().length >= 2 && (
                    <div className="absolute w-full mt-2 rounded-xl overflow-hidden shadow-2xl z-50" style={{ background: "#111", border: "1px solid rgba(255,255,255,0.1)" }}>
                      {searching && results.length === 0 ? (
                        <div className="px-4 py-3 text-sm text-gray-500">Searching live DJs...</div>
                      ) : results.length === 0 ? (
                        <div className="px-4 py-3 text-sm text-gray-500">No live DJs found. Try GO to visit their page.</div>
                      ) : (
                        results.map((dj) => (
                          <Link key={dj.id} href={"/dj/" + dj.url_slug} className="flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition border-b border-white/5 last:border-0">
                            {dj.avatar_url ? (
                              <img src={dj.avatar_url} alt={dj.stage_name} className="w-9 h-9 rounded-lg object-cover flex-shrink-0" />
                            ) : (
                              <div className="w-9 h-9 rounded-lg flex items-center justify-center text-sm font-black flex-shrink-0" style={{ background: "rgba(0,151,167,0.3)", color: "#0097A7" }}>
                                {dj.stage_name.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-bold text-white truncate">{dj.stage_name}</p>
                              <p className="text-xs text-gray-500 truncate">{dj.current_venue ? "Live at " + dj.current_venue : "@" + dj.url_slug}</p>
                            </div>
                            <div className="flex items-center gap-1 flex-shrink-0">
                              <span className="w-1.5 h-1.5 rounded-full" style={{ background: "#0097A7" }} />
                              <span className="text-xs font-bold" style={{ color: "#0097A7" }}>LIVE</span>
                            </div>
                          </Link>
                        ))
                      )}
                    </div>
                  )}
                </div>
                {nearbyDJ && (
                  <button
                    onClick={() => { setShowDropdown(false); setQuery(""); }}
                    className="mt-3 text-xs font-medium transition"
                    style={{ color: "rgba(0,151,167,0.6)" }}
                  >
                    ← Back to nearby DJ
                  </button>
                )}
              </div>
            )}

            {!geoTried && (
              <p className="text-xs text-gray-600 mt-3 text-center">Finding live DJs near you...</p>
            )}
          </div>
        </div>

        {/* How it works */}
        <div className="border-t border-white/5">
          <div className="max-w-6xl mx-auto px-6 py-20">
            <p className="text-xs font-black uppercase tracking-[0.3em] text-gray-600 mb-12">How it works</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
              {[
                { num: "01", title: "Find Your DJ", desc: "Scan the QR code at the venue or search by DJ name, venue, or city." },
                { num: "02", title: "Request a Song", desc: "Add a tip to support the DJ." },
                { num: "03", title: "Keep the Party Going", desc: "Tip the DJ directly. Every dollar goes to keeping the vibe alive." },
              ].map((step) => (
                <div key={step.num}>
                  <p className="text-5xl font-black mb-4" style={{ color: "rgba(0,151,167,0.3)" }}>{step.num}</p>
                  <h3 className="text-lg font-black mb-2 uppercase tracking-wide">{step.title}</h3>
                  <p className="text-sm text-gray-500 leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Patron CTA */}
        <div className="border-t border-white/5">
          <div className="max-w-6xl mx-auto px-6 py-20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-8">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.3em] text-gray-600 mb-3">For Patrons</p>
              <h2 className="text-4xl font-black uppercase tracking-tight leading-none mb-3">
                Be part<br />
                <span style={{ color: "#0097A7" }}>of the night.</span>
              </h2>
              <p className="text-sm text-gray-500 max-w-sm leading-relaxed">
                Request songs, tip your DJ, and track your night. Create a free account and never lose your request history.
              </p>
            </div>
            <div className="flex flex-col gap-3 flex-shrink-0">
              <Link href="/signup" className="px-8 py-4 rounded-xl font-black text-sm tracking-widest uppercase text-white transition hover:opacity-90" style={{ background: "#0097A7" }}>
                Sign Up Free →
              </Link>
              <Link href="/signin" className="px-8 py-4 rounded-xl font-black text-sm tracking-widest uppercase text-center transition hover:opacity-90" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "white" }}>
                Sign In
              </Link>
            </div>
          </div>
        </div>

        <div className="border-t border-white/5">
          <div className="max-w-6xl mx-auto px-6 py-20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-8">
            <div>
              <h2 className="text-4xl font-black uppercase tracking-tight leading-none mb-3">
                Get paid<br />
                <span style={{ color: "#0097A7" }}>to do what<br />you love.</span>
              </h2>
              <p className="text-xs font-black uppercase tracking-[0.3em] text-gray-600 mb-3">For DJs</p>
              <p className="text-sm text-gray-500 max-w-sm leading-relaxed">
                Interact with the crowd and do what you love. Accept song requests directly from your crowd as well as tips. Set up in 5 minutes.
              </p>
            </div>
            <Link
              href="/signup"
              className="flex-shrink-0 px-8 py-4 rounded-xl font-black text-sm tracking-widest uppercase text-white transition hover:opacity-90 glow-teal"
              style={{ background: "#0097A7" }}
            >
              Join as a DJ →
            </Link>
          </div>
        </div>
      </main>

      <footer className="border-t border-white/5 px-6 py-6">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          <span className="text-xs font-black tracking-[0.3em] uppercase text-gray-600">Geaux<span style={{ color: "#0097A7" }}>.fm</span></span>
          <span className="text-xs text-gray-700">© 2026 Geaux · Beta</span>
        </div>
      </footer>

      {showRequestModal && nearbyDJ && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/85 backdrop-blur-sm" onClick={() => setShowRequestModal(false)}>
          <div onClick={e => e.stopPropagation()} className="w-full max-w-md rounded-t-2xl overflow-hidden pb-8" style={{ background: "#0a0a0a", border: "1px solid rgba(0,151,167,0.3)" }}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
              <p className="text-xs font-black uppercase tracking-widest" style={{ color: "#0097A7" }}>♪ Request a Song</p>
              <button onClick={() => setShowRequestModal(false)} className="text-gray-600 hover:text-white text-xl">×</button>
            </div>
            <div className="px-4 pt-4">
              <RequestSongButton djId={nearbyDJ.id} djName={nearbyDJ.stage_name} djSlug={nearbyDJ.url_slug} />
            </div>
          </div>
        </div>
      )}

      {showTipModal && nearbyDJ && (
        <TipModal
          djId={nearbyDJ.id}
          djName={nearbyDJ.stage_name}
          djSlug={nearbyDJ.url_slug}
          onClose={() => setShowTipModal(false)}
        />
      )}
    </div>
  );
}

"use client";
import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import RequestSongButton from "../dj/[stage_name]/RequestSongButton";
import TipModal from "../dj/[stage_name]/TipModal";

const BRAND = "#0097A7";

export default function PatronHome() {
  const [patron, setPatron] = useState<any>(null);
  const [liveDJs, setLiveDJs] = useState<any[]>([]);
  const [favorites, setFavorites] = useState<any[]>([]);
  const [recentRequests, setRecentRequests] = useState<any[]>([]);
  const [upcomingEvents, setUpcomingEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTip, setActiveTip] = useState<any>(null);

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { window.location.href = "/signin"; return; }

      const [patronRes, djRes, favRes, reqRes, evRes] = await Promise.all([
        supabase.from("patrons").select("*").eq("id", user.id).single(),
        supabase.from("djs").select("id,stage_name,url_slug,avatar_url,current_venue,now_playing,now_playing_art,is_live").eq("is_live", true).limit(10),
        supabase.from("patron_favorites").select("djs(id,stage_name,url_slug,avatar_url,is_live,now_playing)").eq("patron_id", user.id),
        supabase.from("song_requests").select("*, djs(stage_name,url_slug)").eq("patron_id", user.id).order("created_at", { ascending: false }).limit(3),
        supabase.from("dj_events").select("*, djs(stage_name,url_slug,avatar_url)").gte("event_date", new Date().toISOString().split("T")[0]).eq("is_public", true).order("event_date", { ascending: true }).limit(10),
      ]);

      if (patronRes.data) setPatron(patronRes.data);
      if (djRes.data) setLiveDJs(djRes.data);
      if (favRes.data) setFavorites(favRes.data.map((f: any) => f.djs).filter(Boolean));
      if (reqRes.data) setRecentRequests(reqRes.data);
      if (evRes.data) setUpcomingEvents(evRes.data);
      setLoading(false);
    }
    load();
  }, []);

  if (loading) return (
    <div className="min-h-screen bg-black flex items-center justify-center">
      <div className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: BRAND, borderTopColor: "transparent" }} />
    </div>
  );

  const displayName = patron?.display_name || "there";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="min-h-screen bg-black text-white" style={{ fontFamily: "Space Grotesk, sans-serif", paddingBottom: "100px" }}>
      {/* Header */}
      <div className="px-5 pt-14 pb-6 flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500">{greeting},</p>
          <p className="text-2xl font-black">{displayName} 👋</p>
        </div>
        <div className="flex items-center gap-3">
          <a href="/patron-dashboard" className="text-xs font-black uppercase tracking-widest px-3 py-2 rounded-xl" style={{ background: "rgba(255,255,255,0.06)", color: "#9CA3AF" }}>Portal</a>
          <a href="/" className="text-xs font-black uppercase tracking-widest" style={{ color: BRAND }}>GEAUX</a>
        </div>
      </div>

      {/* Live Right Now */}
      {liveDJs.length > 0 && (
        <section className="mb-8">
          <div className="flex items-center justify-between px-5 mb-3">
            <p className="text-xs uppercase tracking-widest text-gray-500 flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse inline-block" />Live Now</p>
            <span className="text-xs" style={{ color: BRAND }}>{liveDJs.length} DJs live</span>
          </div>
          <div className="flex gap-3 overflow-x-auto px-5 pb-2" style={{ scrollbarWidth: "none" }}>
            {liveDJs.map(dj => (
              <a key={dj.id} href={"/dj/" + dj.url_slug} className="flex-shrink-0 rounded-2xl overflow-hidden" style={{ width: "160px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(0,151,167,0.3)" }}>
                <div className="relative">
                  {dj.avatar_url
                    ? <img src={dj.avatar_url} alt={dj.stage_name} className="w-full h-28 object-cover" />
                    : <div className="w-full h-28 flex items-center justify-center text-3xl font-black" style={{ background: "rgba(0,151,167,0.2)", color: BRAND }}>{dj.stage_name.charAt(0)}</div>}
                  <div className="absolute top-2 left-2 flex items-center gap-1 px-2 py-1 rounded-full" style={{ background: "rgba(0,0,0,0.7)" }}>
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                    <span className="text-xs font-black text-white">LIVE</span>
                  </div>
                </div>
                <div className="p-3">
                  <p className="font-black text-sm text-white truncate">{dj.stage_name}</p>
                  {dj.current_venue && <p className="text-xs text-gray-500 truncate">{dj.current_venue}</p>}
                  {dj.now_playing && <p className="text-xs truncate mt-1" style={{ color: BRAND }}>♪ {dj.now_playing}</p>}
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Your Favorites */}
      {favorites.length > 0 && (
        <section className="mb-8">
          <div className="flex items-center justify-between px-5 mb-3">
            <p className="text-xs uppercase tracking-widest text-gray-500">Your Favorites</p>
            <a href="/patron-dashboard" className="text-xs" style={{ color: BRAND }}>See all</a>
          </div>
          <div className="flex gap-3 overflow-x-auto px-5 pb-2" style={{ scrollbarWidth: "none" }}>
            {favorites.map((dj: any) => (
              <a key={dj.url_slug} href={"/dj/" + dj.url_slug} className="flex-shrink-0 flex flex-col items-center gap-2" style={{ width: "72px" }}>
                <div className="relative">
                  {dj.avatar_url
                    ? <img src={dj.avatar_url} alt={dj.stage_name} className="w-16 h-16 rounded-2xl object-cover" />
                    : <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-xl font-black" style={{ background: "rgba(0,151,167,0.2)", color: BRAND }}>{dj.stage_name.charAt(0)}</div>}
                  {dj.is_live && <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-black flex items-center justify-center" style={{ background: "#ef4444" }}><span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /></div>}
                </div>
                <p className="text-xs font-black text-center text-white truncate w-full">{dj.stage_name}</p>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Upcoming Events */}
      {upcomingEvents.length > 0 && (
        <section className="mb-8">
          <div className="px-5 mb-3">
            <p className="font-black text-white">📅 Upcoming Events</p>
          </div>
          <div className="flex gap-3 overflow-x-auto px-5 pb-2" style={{ scrollbarWidth: "none" }}>
            {upcomingEvents.map((ev: any) => (
              <a key={ev.id} href={"/dj/" + ev.djs?.url_slug} className="flex-shrink-0 rounded-2xl overflow-hidden" style={{ width: "200px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
                {ev.flyer_url
                  ? <img src={ev.flyer_url} alt={ev.title} className="w-full h-28 object-cover" />
                  : <div className="w-full h-28 flex items-center justify-center" style={{ background: "rgba(0,151,167,0.1)" }}>
                      <span className="text-3xl">🎧</span>
                    </div>}
                <div className="p-3">
                  <p className="text-xs font-black uppercase tracking-widest mb-1" style={{ color: BRAND }}>
                    {new Date(ev.event_date + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </p>
                  <p className="font-black text-sm text-white truncate">{ev.title}</p>
                  <p className="text-xs text-gray-500 truncate">{ev.djs?.stage_name}</p>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Recent Requests */}
      {recentRequests.length > 0 && (
        <section className="mb-8 px-5">
          <div className="flex items-center justify-between mb-3">
            <p className="font-black text-white">♪ Recent Requests</p>
            <a href="/patron-dashboard" className="text-xs" style={{ color: BRAND }}>See all</a>
          </div>
          <div className="rounded-2xl overflow-hidden" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
            {recentRequests.map((req, i) => (
              <div key={req.id} className="flex items-center justify-between px-5 py-3.5" style={{ borderTop: i > 0 ? "1px solid rgba(255,255,255,0.04)" : "none", opacity: req.status === "declined" ? 0.35 : 1 }}>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-black truncate" style={{ color: req.status === "declined" ? "#6B7280" : "white", textDecoration: req.status === "declined" ? "line-through" : "none" }}>{req.song_title}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    {req.artist && <p className="text-xs text-gray-600 truncate">{req.artist}</p>}
                    {req.djs && <p className="text-xs text-gray-700">@ {req.djs.stage_name}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-2 ml-3 flex-shrink-0">
                  {req.status === "played" && <span className="text-base font-black" style={{ color: BRAND }}>✓</span>}
                  {req.status === "playing" && <span className="text-xs px-2 py-0.5 rounded-full font-black" style={{ background: "rgba(250,199,117,0.15)", color: "#FAC775" }}>● now playing</span>}
                  {req.status === "pending" && <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(255,255,255,0.05)", color: "#6B7280" }}>in queue</span>}
                  {req.status === "declined" && <span className="text-xs" style={{ color: "rgba(255,255,255,0.2)" }}>—</span>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Empty state */}
      {liveDJs.length === 0 && favorites.length === 0 && recentRequests.length === 0 && (
        <div className="px-5 py-20 text-center">
          <p className="text-4xl mb-4">🎧</p>
          <p className="font-black text-white text-lg mb-2">No activity yet</p>
          <p className="text-sm text-gray-500 mb-6">Find a live DJ near you and request your first song</p>
          <a href="/patron-dashboard" className="inline-block px-6 py-3 rounded-xl font-black text-sm text-white" style={{ background: BRAND }}>Go to Portal</a>
        </div>
      )}

      {/* Floating Bottom Nav */}
      <div className="fixed bottom-4 left-0 right-0 z-50 flex justify-center px-6">
        <div className="flex items-center gap-0 px-2 py-1 rounded-xl" style={{ background: "rgba(0,0,0,0.8)", border: "1px solid rgba(255,255,255,0.08)", backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)" }}>
          <a href="/patron-home" className="flex flex-col items-center gap-0 px-3 py-0.5 rounded-lg transition hover:opacity-80">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0097A7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
              <polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
            <span className="text-xs font-black" style={{ fontSize: "9px", letterSpacing: ".1em", color: "#0097A7" }}>HOME</span>
          </a>
          <div style={{ width: "1px", height: "32px", background: "rgba(255,255,255,0.08)" }} />
          <a href="/search" className="flex flex-col items-center gap-0 px-3 py-0.5 rounded-lg transition hover:opacity-80">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"/>
              <line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <span className="text-xs font-black text-white" style={{ fontSize: "9px", letterSpacing: ".1em" }}>SEARCH</span>
          </a>
          <div style={{ width: "1px", height: "32px", background: "rgba(255,255,255,0.08)" }} />
          <a href="/patron-dashboard" className="flex flex-col items-center gap-0 px-3 py-0.5 rounded-lg transition hover:opacity-80">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
            <span className="text-xs font-black text-white" style={{ fontSize: "9px", letterSpacing: ".1em" }}>MY PORTAL</span>
          </a>
        </div>
      </div>

      {activeTip && (
        <TipModal djId={activeTip.id} djName={activeTip.stage_name} djSlug={activeTip.url_slug} onClose={() => setActiveTip(null)} />
      )}
    </div>
  );
}

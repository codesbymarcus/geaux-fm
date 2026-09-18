"use client";

import { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import { useParams } from "next/navigation";
import { supabase } from "../../lib/supabase";
import RequestSongButton from "./RequestSongButton";
import TipModal from "./TipModal";
import SpinningRecord from "./SpinningRecord";
import BookingModal from "./BookingModal";

type DJ = {
  id: string;
  stage_name: string;
  url_slug: string;
  bio: string | null;
  is_live: boolean;
  current_venue: string | null;
  now_playing: string | null;
  now_playing_art: string | null;
  avatar_url: string | null;
  genres: string[] | null;
  instagram: string | null;
  tiktok: string | null;
  soundcloud: string | null;
  spotify: string | null;
  facebook: string | null;
  youtube: string | null;
};

export default function DJProfilePage() {
  const params = useParams();
  const decodedSlug = decodeURIComponent(params.stage_name as string).toLowerCase();
  const [dj, setDj] = useState<DJ | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const [favoriteCount, setFavoriteCount] = useState(0);
  const [favLoading, setFavLoading] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const [favMessage, setFavMessage] = useState("");
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [events, setEvents] = useState<any[]>([]);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [isOwnProfile, setIsOwnProfile] = useState(false);
  const [inlineBookingOpen, setInlineBookingOpen] = useState(false);
  const [menuBookingOpen, setMenuBookingOpen] = useState(false);
  const [showNav, setShowNav] = useState(true);
  const barRef = useRef<HTMLDivElement>(null);




  useEffect(() => {
    const checkNav = () => {
      if (!barRef.current) return;
      const barRect = barRef.current.getBoundingClientRect();
      const navZoneTop = window.innerHeight - 100;
      // Hide nav only when bars are in the bottom 100px zone where nav sits
      const barsNearNav = barRect.top < window.innerHeight && barRect.bottom > navZoneTop;
      // Also hide when bars are below viewport (not yet scrolled to)
      const barsBelow = barRect.top > window.innerHeight;
      setShowNav(!barsNearNav && !barsBelow);
    };
    // Run after a short delay to let page render
    const init = setTimeout(checkNav, 100);
    window.addEventListener("scroll", checkNav, { passive: true });
    window.addEventListener("resize", checkNav, { passive: true });
    return () => {
      clearTimeout(init);
      window.removeEventListener("scroll", checkNav);
      window.removeEventListener("resize", checkNav);
    };
  }, []);

  useEffect(() => {
    async function loadDJ() {
      const { data, error } = await supabase.from("djs").select("*").eq("url_slug", decodedSlug).single();
      if (error || !data) { setNotFound(true); return; }
      setDj(data);
    }
    loadDJ();
  }, [decodedSlug]);

  useEffect(() => {
    if (!dj?.id) return;
    const djIdForEvents = dj.id;
    async function loadEvents() {
      const { data } = await supabase.from("dj_events").select("*").eq("dj_id", djIdForEvents).gte("event_date", new Date().toISOString().split("T")[0]).order("event_date", { ascending: true });
      if (data) setEvents(data);
    }
    loadEvents();
  }, [dj?.id]);

  useEffect(() => {
    if (!dj?.id) return;
    const djId = dj.id;
    async function loadFavorite() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setIsOwnProfile(user.id === djId);
      const { data: favs } = await supabase.from("patron_favorites").select("dj_id").eq("patron_id", user.id);
      if (favs) {
        setFavoriteCount(favs.length);
        setIsFavorite(favs.some(f => f.dj_id === djId));
      }
    }
    loadFavorite();
  }, [dj?.id]);

  const toggleFavorite = async () => {
    if (!dj?.id || favLoading) return;
    setFavLoading(true);
    setMenuOpen(false);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { window.location.href = "/signin"; return; }
    if (isFavorite) {
      await supabase.from("patron_favorites").delete().eq("patron_id", user.id).eq("dj_id", dj.id);
      setIsFavorite(false);
      setFavoriteCount(c => Math.max(0, c - 1));
      setFavMessage("Removed from your Top 8");
    } else {
      if (favoriteCount >= 8) { setFavMessage("Your Top 8 is full"); setFavLoading(false); setTimeout(() => setFavMessage(""), 2500); return; }
      await supabase.from("patron_favorites").insert({ patron_id: user.id, dj_id: dj.id });
      setIsFavorite(true);
      setFavoriteCount(c => c + 1);
      setFavMessage("Added to your Top 8");
    }
    setFavLoading(false);
    setTimeout(() => setFavMessage(""), 2500);
  };

  const shareProfile = async () => {
    setMenuOpen(false);
    const url = window.location.href;
    if (navigator.share) {
      try { await navigator.share({ title: dj?.stage_name, url }); return; } catch {}
    }
    await navigator.clipboard.writeText(url);
    setFavMessage("Link copied!");
    setTimeout(() => setFavMessage(""), 2500);
  };

  useEffect(() => {
    if (!dj?.id) return;
    const channel = supabase
      .channel("dj_profile_" + dj.id)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "djs" }, (payload) => {
        if (payload.new && (payload.new as any).id === dj.id) {
          if (!document.querySelector('[data-payment-modal="true"]')) {
            setDj((prev) => prev ? { ...prev, ...(payload.new as DJ) } : prev);
          }
        }
      })
      .subscribe();
    const poll = setInterval(async () => {
      if (document.querySelector('[data-payment-modal="true"]')) return;
      const { data } = await supabase.from("djs").select("now_playing,now_playing_art,is_live,current_venue").eq("id", dj.id).single();
      if (data) setDj((prev) => {
        if (!prev) return prev;
        if (prev.now_playing === data.now_playing && prev.now_playing_art === data.now_playing_art && prev.is_live === data.is_live && prev.current_venue === data.current_venue) return prev;
        return { ...prev, ...data };
      });
    }, 2000);
    return () => { supabase.removeChannel(channel); clearInterval(poll); };
  }, [dj?.id]);

  if (notFound) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center px-6">
        <div className="text-center">
          <p className="text-xs uppercase tracking-widest text-gray-600 mb-4">404</p>
          <h1 className="text-5xl font-black uppercase tracking-tight mb-4">DJ not found.</h1>
          <p className="text-gray-500 mb-8">No DJ at /{decodedSlug}</p>
          <a href="/" className="text-white underline hover:no-underline text-sm">Back to home</a>
        </div>
      </div>
    );
  }

  if (!dj) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <p className="text-xs uppercase tracking-widest text-gray-600">Loading...</p>
      </div>
    );
  }

  const cleanHandle = (handle: string) => handle.replace("@", "");
  const liveText = dj.current_venue ? "Live at " + dj.current_venue : "Live Now";

  const InstagramIcon = () => (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
  );
  const TikTokIcon = () => (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5.8 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1.84-.1z"/></svg>
  );
  const SoundCloudIcon = () => (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><path d="M7 17.939h-1v-8.068c.308-.231.639-.429 1-.566v8.634zm3 0h1v-9.224c-.298-.198-.633-.346-1-.43v9.654zm-2 0h1v-9.654c-.367.084-.702.232-1 .43v9.224zm-4 0h1v-7.348c-.4.219-.739.526-1 .897v6.451zm-2-2.066c-.523.65-.79 1.41-.79 2.066h1.58c0-.656-.267-1.416-.79-2.066zm10-5.452v7.518h7.027c1.628-.182 2.973-1.527 2.973-3.255 0-1.812-1.469-3.281-3.281-3.281-.295 0-.581.04-.853.114-.222-2.071-1.969-3.683-4.103-3.683-.682 0-1.323.169-1.889.461.054.244.116.481.126.681l-.04 1.445z"/></svg>
  );
  const SpotifyIcon = () => (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.78-.179-.9-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.42 1.56-.299.421-1.02.599-1.559.3z"/></svg>
  );
  const FacebookIcon = () => (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
  );
  const YouTubeIcon = () => (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
  );

  const socials = [
    { name: "Instagram", url: dj.instagram ? "https://instagram.com/" + cleanHandle(dj.instagram) : null, icon: <InstagramIcon />, color: "#E1306C" },
    { name: "TikTok", url: dj.tiktok ? "https://tiktok.com/@" + cleanHandle(dj.tiktok) : null, icon: <TikTokIcon />, color: "#69C9D0" },
    { name: "SoundCloud", url: dj.soundcloud ? "https://soundcloud.com/" + cleanHandle(dj.soundcloud) : null, icon: <SoundCloudIcon />, color: "#FF5500" },
    { name: "Spotify", url: dj.spotify ? "https://open.spotify.com/artist/" + cleanHandle(dj.spotify) : null, icon: <SpotifyIcon />, color: "#1DB954" },
    { name: "Facebook", url: dj.facebook ? "https://facebook.com/" + cleanHandle(dj.facebook) : null, icon: <FacebookIcon />, color: "#1877F2" },
    { name: "YouTube", url: dj.youtube ? "https://youtube.com/" + cleanHandle(dj.youtube) : null, icon: <YouTubeIcon />, color: "#FF0000" },
  ];
  const activeSocials = socials.filter((s) => s.url);

  return (
    <div className="bg-black text-white" style={{ minHeight: "100dvh", backgroundColor: "#000000" }}>
      <style>{`
        @keyframes pulse-glow { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
        @keyframes eq-bar { 0%, 100% { transform: scaleY(0.4); } 50% { transform: scaleY(1); } }
        @keyframes spin-vinyl { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>

      <header className="px-6 py-4 flex justify-center items-center relative">
        <a href="/" className="text-xs uppercase tracking-widest hover:opacity-70 transition" style={{ color: "#374151" }}>GEAUX</a>
        <div className="absolute right-6 top-1/2 -translate-y-1/2">
          <button onClick={() => setMenuOpen(o => !o)} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/5 transition text-gray-500">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>
          </button>
          {menuOpen && typeof document !== "undefined" && createPortal(
            <>
              <div className="fixed inset-0" style={{ zIndex: 9998 }} onClick={() => setMenuOpen(false)} />
              <div className="fixed right-4 w-52 rounded-xl overflow-hidden" style={{ top: "60px", background: "#111", border: "1px solid rgba(255,255,255,0.1)", zIndex: 99999 }}>
                <button onClick={toggleFavorite} disabled={favLoading}
                  className="w-full text-left px-4 py-3 text-sm font-bold hover:bg-white/5 transition disabled:opacity-50"
                  style={{ color: isFavorite ? "#f87171" : "white" }}>
                  {isFavorite ? "Remove from Top 8" : "Add to Top 8"}
                </button>
                <button onClick={() => { setCalendarOpen(true); setMenuOpen(false); }} className="w-full text-left px-4 py-3 text-sm font-bold text-white hover:bg-white/5 transition border-t border-white/5">
                  Upcoming Shows
                </button>
                <button onClick={() => { setMenuBookingOpen(true); setMenuOpen(false); }} className="w-full text-left px-4 py-3 text-sm font-bold text-white hover:bg-white/5 transition border-t border-white/5">
                  Book Me As Your DJ
                </button>
                <a href={"/dj/" + dj.url_slug + "/submit"} className="block w-full text-left px-4 py-3 text-sm font-bold text-white hover:bg-white/5 transition border-t border-white/5">
                  Submit a Song
                </a>
                <button onClick={() => { setShowQR(true); setMenuOpen(false); }} className="w-full text-left px-4 py-3 text-sm font-bold text-white hover:bg-white/5 transition border-t border-white/5">
                  Show QR Code
                </button>
                <button onClick={shareProfile} className="w-full text-left px-4 py-3 text-sm font-bold text-white hover:bg-white/5 transition border-t border-white/5">
                  Share Profile
                </button>
              </div>
            </>,
            document.body
          )}
        </div>
      </header>
      {showQR && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 backdrop-blur-sm" onClick={() => setShowQR(false)}>
          <p className="text-xs uppercase tracking-widest text-gray-500 mb-6">Scan to request a song or tip</p>
          <div className="bg-white p-6 rounded-2xl mb-6">
            <img src={"https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=" + encodeURIComponent("https://geaux.fm/dj/" + dj.url_slug)} alt="QR Code" className="w-48 h-48" />
          </div>
          <p className="text-xl font-black text-white mb-1">{dj.stage_name}</p>
          <p className="text-sm text-gray-500 mb-8">geaux.fm/dj/{dj.url_slug}</p>
          <p className="text-xs text-gray-700">Tap anywhere to close</p>
        </div>
      )}

      {favMessage && (
        <div className="fixed top-16 left-0 right-0 z-50 flex justify-center px-6">
          <div className="px-4 py-2 rounded-full text-xs font-black" style={{ background: "rgba(0,151,167,0.15)", border: "1px solid rgba(0,151,167,0.4)", color: "#0097A7" }}>
            {favMessage}
          </div>
        </div>
      )}

      <div className="max-w-2xl mx-auto px-6 pt-4" style={{ paddingBottom: "50px" }}>
        <div className="flex flex-col items-center mb-8">
          <div className="relative mb-6">
            {dj.avatar_url ? (
              <button onClick={() => setLightboxOpen(true)} className="block">
                <img src={dj.avatar_url} alt={dj.stage_name} className="w-28 h-28 rounded-2xl object-cover hover:opacity-90 transition" />
              </button>
            ) : (
              <div className="w-28 h-28 rounded-2xl flex items-center justify-center text-4xl font-black" style={{ background: "rgba(0,151,167,0.2)", color: "#0097A7" }}>
                {dj.stage_name.charAt(0).toUpperCase()}
              </div>
            )}
            {dj.is_live && (
              <div className="absolute -bottom-2 -right-2 w-6 h-6 rounded-full border-2 border-black flex items-center justify-center" style={{ background: "#ef4444" }}>
                <span className="w-2 h-2 rounded-full bg-white" style={{ animation: "pulse-glow 1.5s ease-in-out infinite" }} />
              </div>
            )}
          </div>

          <h1 className="text-4xl sm:text-5xl font-black uppercase tracking-tight text-center mb-2">{dj.stage_name}</h1>
          <p className="text-xs text-gray-600 mb-4">@{dj.url_slug}</p>

          {dj.is_live ? (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full mb-4" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: "#ef4444", animation: "pulse-glow 1.5s ease-in-out infinite" }} />
              <span className="text-xs font-black uppercase tracking-widest text-gray-400">{liveText}</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-4" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
              <span className="w-1.5 h-1.5 bg-gray-700 rounded-full" />
              <span className="text-xs text-gray-600 uppercase tracking-widest font-bold">Off Stage</span>
            </div>
          )}

          {dj.now_playing && (
            <div className="-mb-2">
              <SpinningRecord artUrl={dj.now_playing_art || null} nowPlaying={dj.now_playing} />
            </div>
          )}
        </div>

        {dj.bio && (
          <p className="text-gray-400 text-center text-base mb-6 leading-relaxed max-w-md mx-auto">{dj.bio}</p>
        )}

        {dj.genres && dj.genres.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2 mb-10">
            {dj.genres.map((genre: string) => (
              <span key={genre} className="text-xs font-black uppercase tracking-widest px-3 py-1.5 rounded-full" style={{ background: "rgba(0,151,167,0.12)", border: "1px solid rgba(0,151,167,0.25)", color: "#0097A7" }}>
                {genre}
              </span>
            ))}
          </div>
        )}



        <div ref={barRef} className="max-w-sm mx-auto space-y-1 mb-6">
          <div className="flex gap-2 items-center px-1">
            <p className="flex-[3] text-xs font-black uppercase tracking-widest text-center" style={{ color: "rgba(255,255,255,0.35)" }}>Song Request</p>
            <p className="flex-[1] text-xs font-black uppercase tracking-widest text-center" style={{ color: "rgba(255,255,255,0.35)" }}>Tip the DJ</p>
          </div>
          <div className="flex gap-2 items-stretch">
            <div className="flex-[3]" onFocus={() => setShowNav(false)}>
              <RequestSongButton djId={dj.id} djName={dj.stage_name} djSlug={dj.url_slug} />
            </div>
            <div className="flex-[1]">
              <TipModal djId={dj.id} djName={dj.stage_name} djSlug={dj.url_slug} />
            </div>
          </div>
        </div>

        <div className="mt-6 pt-6 border-t border-white/5 flex items-center justify-center gap-2">
          <button onClick={() => setInlineBookingOpen(true)}
            className="text-xs font-black uppercase tracking-widest transition"
            style={{ color: "#0097A7" }}>
            Book Me
          </button>
          {events.length > 0 && (
            <>
              <span className="text-gray-700 text-xs">/</span>
              <span className="text-xs font-black uppercase tracking-widest text-gray-500">Upcoming Shows</span>
            </>
          )}
        </div>

        {inlineBookingOpen && (
          <BookingModal djId={dj.id} djName={dj.stage_name} djSlug={dj.url_slug} onClose={() => setInlineBookingOpen(false)} />
        )}

        {events.length > 0 && (
          <div className="mt-4">
            <div className="max-w-sm mx-auto divide-y divide-white/5" style={{ maxHeight: "186px", overflowY: events.length > 3 ? "auto" : "visible" }}>
              {events.map((ev) => (
                <button key={ev.id} onClick={() => setSelectedEvent(ev)}
                  className="w-full flex items-center gap-3 py-3 text-left transition hover:opacity-70">
                  <div className="text-center min-w-[36px] flex-shrink-0">
                    <p className="text-xs font-black" style={{ color: "#0097A7" }}>{new Date(ev.event_date + "T00:00:00").toLocaleDateString("en-US", { month: "short" }).toUpperCase()}</p>
                    <p className="text-base font-black text-white">{new Date(ev.event_date + "T00:00:00").getDate()}</p>
                  </div>
                  <p className="text-sm font-black text-white truncate flex-1">{ev.venue_name}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {activeSocials.length > 0 && (
          <div className="mt-6 pt-6 border-t border-white/5">
            <p className="text-xs uppercase tracking-widest text-gray-700 text-center mb-6">Follow {dj.stage_name}</p>
            <div className="flex flex-wrap justify-center gap-3">
              {activeSocials.map((social) => (
                <a key={social.name} href={social.url || "#"} target="_blank" rel="noopener noreferrer" title={social.name}
                  className="w-12 h-12 rounded-xl flex items-center justify-center transition hover:opacity-80"
                  style={{ background: (social.color || "#6B7280") + "18", border: "1px solid " + (social.color || "#6B7280") + "44", color: social.color || "#6B7280" }}>
                  {social.icon}
                </a>
              ))}
            </div>
          </div>
        )}
        <div className="mt-6 text-center">
          <a href="/" className="text-xs uppercase tracking-widest hover:opacity-70 transition" style={{ color: "#374151" }}>GEAUX<span style={{ color: "#0097A7" }}>.FM</span></a>
        </div>
      </div>


      {menuBookingOpen && (
        <BookingModal djId={dj.id} djName={dj.stage_name} djSlug={dj.url_slug} onClose={() => setMenuBookingOpen(false)} />
      )}

      {selectedEvent && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-[70] flex items-end sm:items-center justify-center" onClick={() => setSelectedEvent(null)}>
          <div className="bg-black border border-white/10 rounded-t-2xl sm:rounded-2xl w-full sm:max-w-sm p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-5">
              <div>
                <p className="text-xs uppercase tracking-widest mb-1" style={{ color: "#0097A7" }}>
                  {new Date(selectedEvent.event_date + "T00:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
                </p>
                <h2 className="text-xl font-black text-white">{selectedEvent.venue_name}</h2>
              </div>
              <button onClick={() => setSelectedEvent(null)} className="text-gray-500 hover:text-white text-2xl leading-none ml-4 flex-shrink-0">×</button>
            </div>
            {selectedEvent.flyer_url && (
              <div className="mb-3 rounded-xl overflow-hidden">
                <img src={selectedEvent.flyer_url} alt="Event flyer" className="w-full object-cover rounded-xl" style={{ maxHeight: "280px" }} />
              </div>
            )}
            {selectedEvent.start_time && (
              <div className="rounded-xl p-3 mb-3" style={{ background: "rgba(255,255,255,0.03)" }}>
                <p className="text-xs uppercase tracking-widest text-gray-600 mb-1">Start Time</p>
                <p className="text-sm font-black text-white">{selectedEvent.start_time.slice(0,5)}</p>
              </div>
            )}
            {selectedEvent.description && (
              <div className="rounded-xl p-3" style={{ background: "rgba(255,255,255,0.03)" }}>
                <p className="text-xs uppercase tracking-widest text-gray-600 mb-1">Details</p>
                <p className="text-sm text-white">{selectedEvent.description}</p>
              </div>
            )}
            {isOwnProfile && (
              <button onClick={async () => {
                await supabase.from("dj_events").delete().eq("id", selectedEvent.id);
                setEvents(prev => prev.filter(e => e.id !== selectedEvent.id));
                setSelectedEvent(null);
              }}
                className="w-full py-3 rounded-xl font-black text-xs tracking-widest uppercase transition mt-4"
                style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)", color: "#f87171" }}>
                Delete Show
              </button>
            )}
            <button onClick={() => setSelectedEvent(null)}
              className="w-full py-3 rounded-xl font-black text-xs tracking-widest uppercase text-white transition mt-2"
              style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}>
              CLOSE
            </button>
          </div>
        </div>
      )}

      {calendarOpen && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-[70] flex items-end sm:items-center justify-center" onClick={() => setCalendarOpen(false)}>
          <div className="bg-black border border-white/10 rounded-t-2xl sm:rounded-2xl w-full sm:max-w-md max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 bg-black flex justify-between items-start p-6 pb-4 border-b border-white/5">
              <div>
                <h2 className="text-xl font-black text-white">Upcoming Shows</h2>
                <p className="text-sm text-gray-500 mt-1">Catch {dj.stage_name} live</p>
              </div>
              <button onClick={() => setCalendarOpen(false)} className="text-gray-500 hover:text-white text-2xl leading-none ml-4 flex-shrink-0">×</button>
            </div>
            <div className="p-6">
              {events.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-3xl mb-3">📅</p>
                  <p className="text-sm text-gray-600">No upcoming shows scheduled yet</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {events.map((ev) => (
                    <div key={ev.id} className="flex items-center gap-3 rounded-xl p-3" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                      <div className="text-center min-w-[40px] flex-shrink-0">
                        <p className="text-xs font-black" style={{ color: "#0097A7" }}>{new Date(ev.event_date + "T00:00:00").toLocaleDateString("en-US", { month: "short" }).toUpperCase()}</p>
                        <p className="text-lg font-black text-white">{new Date(ev.event_date + "T00:00:00").getDate()}</p>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-black text-white truncate">{ev.venue_name}</p>
                        {(ev.start_time || ev.description) && (
                          <p className="text-xs text-gray-600 truncate">{ev.start_time ? ev.start_time.slice(0,5) : ""}{ev.start_time && ev.description ? " · " : ""}{ev.description || ""}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {lightboxOpen && dj.avatar_url && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[60] flex items-center justify-center p-6" onClick={() => setLightboxOpen(false)}>
          <button onClick={() => setLightboxOpen(false)} className="absolute top-6 right-6 text-white text-3xl leading-none hover:opacity-70 transition">×</button>
          <img src={dj.avatar_url} alt={dj.stage_name} className="max-w-full max-h-full rounded-2xl object-contain" onClick={(e) => e.stopPropagation()} />
        </div>
      )}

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
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"/>
              <line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <span className="text-xs font-black text-white" style={{ fontSize: "9px", letterSpacing: ".1em" }}>SEARCH</span>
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

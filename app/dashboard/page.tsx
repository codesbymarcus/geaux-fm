"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";

type SongRequest = {
  id: string;
  song_title: string;
  artist: string | null;
  comment: string | null;
  status: string;
  created_at: string;
};

export default function DashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [djId, setDjId] = useState<string | null>(null);

  const [stageName, setStageName] = useState("");
  const [urlSlug, setUrlSlug] = useState("");
  const [bio, setBio] = useState("");
  const [isLive, setIsLive] = useState(false);
  const [currentVenue, setCurrentVenue] = useState("");
  const [genres, setGenres] = useState<string[]>([]);
  const [newGenre, setNewGenre] = useState("");
  const [instagram, setInstagram] = useState("");
  const [tiktok, setTiktok] = useState("");
  const [soundcloud, setSoundcloud] = useState("");
  const [spotify, setSpotify] = useState("");
  const [facebook, setFacebook] = useState("");
  const [youtube, setYoutube] = useState("");

  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [geoStatus, setGeoStatus] = useState<"none" | "requesting" | "granted" | "denied">("none");

  const [requests, setRequests] = useState<SongRequest[]>([]);

  const sanitizeSlug = (input: string) => {
    return input.toLowerCase().replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-");
  };

  const autoGenerateSlug = (name: string) => {
    return name.toLowerCase().replace(/[^a-z0-9]/g, "");
  };

  useEffect(() => {
    async function loadProfile() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        window.location.href = "/signin";
        return;
      }
      const { data: dj } = await supabase.from("djs").select("*").eq("id", user.id).single();
      if (dj) {
        setDjId(dj.id);
        setStageName(dj.stage_name || "");
        setUrlSlug(dj.url_slug || autoGenerateSlug(dj.stage_name || ""));
        setBio(dj.bio || "");
        setIsLive(dj.is_live || false);
        setCurrentVenue(dj.current_venue || "");
        setGenres(dj.genres || []);
        setInstagram(dj.instagram || "");
        setTiktok(dj.tiktok || "");
        setSoundcloud(dj.soundcloud || "");
        setSpotify(dj.spotify || "");
        setFacebook(dj.facebook || "");
        setYoutube(dj.youtube || "");
        if (dj.latitude && dj.longitude) {
          setLatitude(dj.latitude);
          setLongitude(dj.longitude);
          setGeoStatus("granted");
        }

        const { data: reqs } = await supabase
          .from("song_requests")
          .select("*")
          .eq("dj_id", dj.id)
          .in("status", ["pending", "playing"])
          .order("created_at", { ascending: false });
        if (reqs) setRequests(reqs);
      }
      setLoading(false);
    }
    loadProfile();
  }, []);

  useEffect(() => {
    if (!djId) return;
    const channel = supabase
      .channel("song_requests_realtime")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "song_requests", filter: "dj_id=eq." + djId },
        (payload) => {
          setRequests((prev) => [payload.new as SongRequest, ...prev]);
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "song_requests", filter: "dj_id=eq." + djId },
        (payload) => {
          const updated = payload.new as SongRequest;
          setRequests((prev) => {
            if (updated.status === "played" || updated.status === "declined") {
              return prev.filter((r) => r.id !== updated.id);
            }
            return prev.map((r) => (r.id === updated.id ? updated : r));
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [djId]);

  const handleToggleLive = () => {
    const goingLive = !isLive;
    setIsLive(goingLive);
    if (goingLive && navigator.geolocation) {
      setGeoStatus("requesting");
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLatitude(pos.coords.latitude);
          setLongitude(pos.coords.longitude);
          setGeoStatus("granted");
        },
        () => {
          setGeoStatus("denied");
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
      );
    }
    if (!goingLive) {
      setGeoStatus("none");
    }
  };

  const updateRequestStatus = async (id: string, status: string) => {
    await supabase.from("song_requests").update({ status }).eq("id", id);
  };

  const handleAddGenre = () => {
    const trimmed = newGenre.trim();
    if (trimmed && !genres.includes(trimmed)) {
      setGenres([...genres, trimmed]);
      setNewGenre("");
    }
  };

  const handleRemoveGenre = (genre: string) => {
    setGenres(genres.filter((g) => g !== genre));
  };

  const handleSave = async () => {
    if (!djId) {
      setSaveMessage("Error: No DJ ID loaded");
      return;
    }
    if (!urlSlug.trim()) {
      setSaveMessage("Error: URL handle is required");
      return;
    }
    setSaving(true);
    setSaveMessage("Saving...");

    const updatePayload: Record<string, unknown> = {
      stage_name: stageName,
      url_slug: urlSlug.toLowerCase(),
      bio: bio,
      is_live: isLive,
      current_venue: currentVenue,
      genres: genres,
      instagram: instagram,
      tiktok: tiktok,
      soundcloud: soundcloud,
      spotify: spotify,
      facebook: facebook,
      youtube: youtube,
    };

    if (isLive && latitude !== null && longitude !== null) {
      updatePayload.latitude = latitude;
      updatePayload.longitude = longitude;
      updatePayload.location_updated_at = new Date().toISOString();
    }

    const { data, error } = await supabase
      .from("djs")
      .update(updatePayload)
      .eq("id", djId)
      .select();
    setSaving(false);
    if (error) {
      if (error.message.includes("duplicate") || error.message.includes("unique")) {
        setSaveMessage("Error: That URL is already taken");
      } else {
        setSaveMessage("Error: " + error.message);
      }
    } else if (!data || data.length === 0) {
      setSaveMessage("Error: No rows updated (RLS may be blocking)");
    } else {
      setSaveMessage("Saved!");
      setTimeout(() => setSaveMessage(""), 3000);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    window.location.href = "/";
  };

  const formatTimeAgo = (dateStr: string) => {
    const now = new Date();
    const then = new Date(dateStr);
    const seconds = Math.floor((now.getTime() - then.getTime()) / 1000);
    if (seconds < 60) return seconds + "s ago";
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return minutes + "m ago";
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return hours + "h ago";
    const days = Math.floor(hours / 24);
    return days + "d ago";
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center">
        <p className="text-sm text-gray-500 uppercase tracking-widest">Loading...</p>
      </div>
    );
  }

  const pendingCount = requests.filter((r) => r.status === "pending").length;

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <header className="border-b border-white/5 px-6 py-4 sticky top-0 bg-zinc-950 z-10">
        <div className="flex justify-between items-center max-w-3xl mx-auto">
          <a href="/" className="text-sm font-bold tracking-widest">TMD</a>
          <div className="flex gap-4 items-center">
            {urlSlug && (
              <a href={"/dj/" + urlSlug} target="_blank" rel="noopener noreferrer" className="text-xs text-gray-400 hover:text-white">Preview</a>
            )}
            <button onClick={handleSignOut} className="text-xs text-gray-400 hover:text-white">Sign out</button>
          </div>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-6 py-12 pb-32">
        <h1 className="text-3xl font-light tracking-tight mb-2">Welcome back{stageName ? ", " + stageName : ""}</h1>
        <p className="text-sm text-gray-500 mb-12">Manage your profile, go live, and update your info.</p>

        {isLive && (
          <section className="mb-12">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xs uppercase tracking-widest text-gray-500">Incoming Requests</h2>
              {pendingCount > 0 && (
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                  <span className="text-xs uppercase tracking-widest text-green-400 font-bold">{pendingCount} new</span>
                </div>
              )}
            </div>
            <div className="bg-zinc-900 border border-white/5 rounded p-6">
              {requests.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-sm text-gray-500 mb-2">No requests yet</p>
                  <p className="text-xs text-gray-600">Share godj.app/dj/{urlSlug} with patrons</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {requests.map((req) => (
                    <div key={req.id} className={"border rounded p-4 " + (req.status === "playing" ? "border-green-400/40 bg-green-500/5" : "border-white/10 bg-zinc-950")}>
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex-1">
                          <p className="text-base font-bold">{req.song_title}</p>
                          {req.artist && <p className="text-sm text-gray-400">{req.artist}</p>}
                          {req.comment && <p className="text-xs text-gray-500 italic mt-2">&quot;{req.comment}&quot;</p>}
                        </div>
                        <div className="text-right ml-4">
                          <p className="text-xs text-gray-500">{formatTimeAgo(req.created_at)}</p>
                          {req.status === "playing" && (
                            <span className="inline-block mt-2 text-xs uppercase tracking-widest text-green-400 font-bold">● Playing</span>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2 mt-4">
                        {req.status === "pending" && (
                          <button onClick={() => updateRequestStatus(req.id, "playing")} className="flex-1 bg-green-500/20 border border-green-400/40 text-green-400 text-xs font-bold tracking-wider py-2 rounded hover:bg-green-500/30 transition">
                            PLAYING NOW
                          </button>
                        )}
                        <button onClick={() => updateRequestStatus(req.id, "played")} className="flex-1 bg-white/5 border border-white/10 text-gray-300 text-xs font-bold tracking-wider py-2 rounded hover:bg-white/10 transition">
                          MARK PLAYED
                        </button>
                        <button onClick={() => updateRequestStatus(req.id, "declined")} className="flex-1 bg-transparent border border-red-400/30 text-red-400 text-xs font-bold tracking-wider py-2 rounded hover:bg-red-500/10 transition">
                          DECLINE
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        <section className="mb-12">
          <h2 className="text-xs uppercase tracking-widest text-gray-500 mb-4">Live Status</h2>
          <div className="bg-zinc-900 border border-white/5 rounded p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-sm font-bold mb-1">{isLive ? "You are LIVE" : "You are off stage"}</p>
                <p className="text-xs text-gray-500">{isLive ? "Patrons can request songs and tip you" : "Toggle on when you start your set"}</p>
              </div>
              <button onClick={handleToggleLive} className={"relative w-14 h-7 rounded-full transition " + (isLive ? "bg-green-500" : "bg-zinc-700")}>
                <span className={"absolute top-1 w-5 h-5 rounded-full bg-white transition " + (isLive ? "left-8" : "left-1")} />
              </button>
            </div>

            {isLive && (
              <div className="mb-4 flex items-center gap-2 text-xs">
                {geoStatus === "requesting" && (
                  <>
                    <span className="w-1.5 h-1.5 bg-yellow-400 rounded-full animate-pulse" />
                    <span className="text-yellow-400">Getting your location...</span>
                  </>
                )}
                {geoStatus === "granted" && (
                  <>
                    <span className="w-1.5 h-1.5 bg-green-400 rounded-full" />
                    <span className="text-green-400">Location ON · Patrons nearby can find you</span>
                  </>
                )}
                {geoStatus === "denied" && (
                  <>
                    <span className="w-1.5 h-1.5 bg-gray-500 rounded-full" />
                    <span className="text-gray-400">Location OFF · Patrons need your direct link</span>
                  </>
                )}
                {geoStatus === "none" && (
                  <>
                    <span className="w-1.5 h-1.5 bg-gray-500 rounded-full" />
                    <span className="text-gray-400">Toggle live to enable location</span>
                  </>
                )}
              </div>
            )}

            <label className="block">
              <span className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">Current Venue</span>
              <input type="text" value={currentVenue} onChange={(e) => setCurrentVenue(e.target.value)} placeholder="e.g. Dahlia Lounge" className="w-full bg-zinc-950 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none focus:border-white/30 transition" />
            </label>
          </div>
        </section>

        <section className="mb-12">
          <h2 className="text-xs uppercase tracking-widest text-gray-500 mb-4">Profile</h2>
          <div className="bg-zinc-900 border border-white/5 rounded p-6 space-y-4">
            <label className="block">
              <span className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">Stage Name</span>
              <input type="text" value={stageName} onChange={(e) => setStageName(e.target.value)} placeholder="DJ Marcus X" className="w-full bg-zinc-950 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none focus:border-white/30 transition" />
              <p className="text-xs text-gray-500 mt-2">This is your display name. Spaces and capital letters allowed.</p>
            </label>
            <label className="block">
              <span className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">URL Handle</span>
              <div className="flex items-center bg-zinc-950 border border-white/10 rounded overflow-hidden">
                <span className="px-4 py-3 text-sm text-gray-500 bg-zinc-900 border-r border-white/10">godj.app/dj/</span>
                <input type="text" value={urlSlug} onChange={(e) => setUrlSlug(sanitizeSlug(e.target.value))} placeholder="djmarcusx" className="flex-1 bg-zinc-950 px-4 py-3 text-sm focus:outline-none transition" />
              </div>
              <p className="text-xs text-gray-500 mt-2">Lowercase letters, numbers, and hyphens only. This is your link.</p>
            </label>
            <label className="block">
              <span className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">Bio</span>
              <textarea value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Tell patrons about your style..." rows={3} className="w-full bg-zinc-950 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none focus:border-white/30 transition resize-none" />
            </label>
          </div>
        </section>

        <section className="mb-12">
          <h2 className="text-xs uppercase tracking-widest text-gray-500 mb-4">Genres</h2>
          <div className="bg-zinc-900 border border-white/5 rounded p-6">
            <div className="flex flex-wrap gap-2 mb-4">
              {genres.length === 0 && (<p className="text-xs text-gray-500">No genres yet. Add some below.</p>)}
              {genres.map((genre) => (
                <span key={genre} className="inline-flex items-center gap-2 text-xs uppercase tracking-widest px-3 py-1 border border-zinc-700 rounded-full text-gray-300">
                  {genre}
                  <button onClick={() => handleRemoveGenre(genre)} className="text-gray-500 hover:text-white">×</button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input type="text" value={newGenre} onChange={(e) => setNewGenre(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddGenre())} placeholder="e.g. House" className="flex-1 bg-zinc-950 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none focus:border-white/30 transition" />
              <button onClick={handleAddGenre} className="px-6 bg-white text-black text-xs font-bold tracking-widest rounded hover:bg-gray-200 transition">ADD</button>
            </div>
          </div>
        </section>

        <section className="mb-12">
          <h2 className="text-xs uppercase tracking-widest text-gray-500 mb-4">Socials</h2>
          <div className="bg-zinc-900 border border-white/5 rounded p-6 space-y-4">
            <label className="block">
              <span className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">Instagram</span>
              <input type="text" value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder="username (no @)" className="w-full bg-zinc-950 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none focus:border-white/30 transition" />
            </label>
            <label className="block">
              <span className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">TikTok</span>
              <input type="text" value={tiktok} onChange={(e) => setTiktok(e.target.value)} placeholder="username (no @)" className="w-full bg-zinc-950 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none focus:border-white/30 transition" />
            </label>
            <label className="block">
              <span className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">SoundCloud</span>
              <input type="text" value={soundcloud} onChange={(e) => setSoundcloud(e.target.value)} placeholder="username" className="w-full bg-zinc-950 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none focus:border-white/30 transition" />
            </label>
            <label className="block">
              <span className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">Spotify</span>
              <input type="text" value={spotify} onChange={(e) => setSpotify(e.target.value)} placeholder="artist ID or username" className="w-full bg-zinc-950 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none focus:border-white/30 transition" />
            </label>
            <label className="block">
              <span className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">Facebook</span>
              <input type="text" value={facebook} onChange={(e) => setFacebook(e.target.value)} placeholder="page name" className="w-full bg-zinc-950 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none focus:border-white/30 transition" />
            </label>
            <label className="block">
              <span className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">YouTube</span>
              <input type="text" value={youtube} onChange={(e) => setYoutube(e.target.value)} placeholder="@channelname" className="w-full bg-zinc-950 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none focus:border-white/30 transition" />
            </label>
          </div>
        </section>
      </div>

      <div className="fixed bottom-0 left-0 right-0 bg-zinc-950 py-4 px-6 border-t border-white/5 z-10">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-4">
          <p className={"text-xs flex-1 " + (saveMessage === "Saved!" ? "text-green-400" : saveMessage.startsWith("Error") ? "text-red-400" : "text-gray-500")}>{saveMessage}</p>
          <button onClick={handleSave} disabled={saving} className="px-8 py-4 bg-white text-black font-bold tracking-wider text-sm rounded hover:bg-gray-200 transition disabled:opacity-50 disabled:cursor-not-allowed">
            {saving ? "SAVING..." : "SAVE CHANGES"}
          </button>
        </div>
      </div>
    </div>
  );
}

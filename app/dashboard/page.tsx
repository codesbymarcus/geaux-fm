"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";

export default function DashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [djId, setDjId] = useState<string | null>(null);

  const [stageName, setStageName] = useState("");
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

  useEffect(() => {
    async function loadProfile() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push("/signin");
        return;
      }
      const { data: dj, error: djError } = await supabase.from("djs").select("*").eq("id", user.id).single();
      if (djError) {
        console.error("Load error:", djError);
        setSaveMessage("Load error: " + djError.message);
      }
      if (dj) {
        setDjId(dj.id);
        setStageName(dj.stage_name || "");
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
      }
      setLoading(false);
    }
    loadProfile();
  }, [router]);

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
    setSaving(true);
    setSaveMessage("Saving...");
    const { data, error } = await supabase
      .from("djs")
      .update({
        stage_name: stageName,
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
      })
      .eq("id", djId)
      .select();
    setSaving(false);
    if (error) {
      console.error("Save error:", error);
      setSaveMessage("Error: " + error.message);
    } else if (!data || data.length === 0) {
      setSaveMessage("Error: No rows updated (RLS may be blocking)");
    } else {
      setSaveMessage("Saved!");
      setTimeout(() => setSaveMessage(""), 3000);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center">
        <p className="text-sm text-gray-500 uppercase tracking-widest">Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <header className="border-b border-white/5 px-6 py-4 sticky top-0 bg-zinc-950 z-10">
        <div className="flex justify-between items-center max-w-3xl mx-auto">
          <a href="/" className="text-sm font-bold tracking-widest">TMD</a>
          <div className="flex gap-4 items-center">
            {stageName && (
              <a href={"/dj/" + stageName} target="_blank" rel="noopener noreferrer" className="text-xs text-gray-400 hover:text-white">Preview</a>
            )}
            <button onClick={handleSignOut} className="text-xs text-gray-400 hover:text-white">Sign out</button>
          </div>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-6 py-12 pb-32">
        <h1 className="text-3xl font-light tracking-tight mb-2">Welcome back{stageName ? ", " + stageName : ""}</h1>
        <p className="text-sm text-gray-500 mb-12">Manage your profile, go live, and update your info.</p>

        <section className="mb-12">
          <h2 className="text-xs uppercase tracking-widest text-gray-500 mb-4">Live Status</h2>
          <div className="bg-zinc-900 border border-white/5 rounded p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <p className="text-sm font-bold mb-1">{isLive ? "You are LIVE" : "You are off stage"}</p>
                <p className="text-xs text-gray-500">{isLive ? "Patrons can request songs and tip you" : "Toggle on when you start your set"}</p>
              </div>
              <button onClick={() => setIsLive(!isLive)} className={"relative w-14 h-7 rounded-full transition " + (isLive ? "bg-green-500" : "bg-zinc-700")}>
                <span className={"absolute top-1 w-5 h-5 rounded-full bg-white transition " + (isLive ? "left-8" : "left-1")} />
              </button>
            </div>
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
              <input type="text" value={stageName} onChange={(e) => setStageName(e.target.value)} placeholder="djmarcus" className="w-full bg-zinc-950 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none focus:border-white/30 transition" />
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
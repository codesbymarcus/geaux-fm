"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

const BRAND = "#00897B";

type SongRequest = {
  id: string;
  song_title: string;
  artist: string | null;
  status: string;
  created_at: string;
  dj_id: string;
  djs?: { stage_name: string; url_slug: string };
};

type PatronProfile = {
  id: string;
  display_name: string | null;
  username: string | null;
  avatar_color: string;
  total_requests: number;
  created_at: string;
};

export default function PatronDashboard() {
  const [loading, setLoading] = useState(true);
  const [patron, setPatron] = useState<PatronProfile | null>(null);
  const [requests, setRequests] = useState<SongRequest[]>([]);
  const [displayName, setDisplayName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  useEffect(() => {
    async function loadProfile() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        window.location.href = "/signin";
        return;
      }

      const { data: patronData } = await supabase
        .from("patrons")
        .select("*")
        .eq("id", user.id)
        .single();

      if (patronData) {
        setPatron(patronData);
        setDisplayName(patronData.display_name || "");
      }

      const { data: reqData } = await supabase
        .from("song_requests")
        .select("*, djs(stage_name, url_slug)")
        .eq("patron_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50);

      if (reqData) setRequests(reqData);
      setLoading(false);
    }
    loadProfile();
  }, []);

  const handleSave = async () => {
    if (!patron) return;
    setSaving(true);
    const { error } = await supabase
      .from("patrons")
      .update({ display_name: displayName })
      .eq("id", patron.id);
    setSaving(false);
    if (error) {
      setSaveMessage("Error: " + error.message);
    } else {
      setSaveMessage("Saved!");
      setTimeout(() => setSaveMessage(""), 3000);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    window.location.href = "/";
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center">
        <p className="text-sm text-gray-500 uppercase tracking-widest">Loading...</p>
      </div>
    );
  }

  const playedCount = requests.filter((r) => r.status === "played").length;
  const pendingCount = requests.filter((r) => r.status === "pending" || r.status === "playing").length;

  // Favorite DJ — most requests sent to
  const djCounts: Record<string, { name: string; slug: string; count: number }> = {};
  requests.forEach((r) => {
    if (r.djs) {
      if (!djCounts[r.dj_id]) {
        djCounts[r.dj_id] = { name: r.djs.stage_name, slug: r.djs.url_slug, count: 0 };
      }
      djCounts[r.dj_id].count++;
    }
  });
  const favDJ = Object.values(djCounts).sort((a, b) => b.count - a.count)[0];

  // Top songs requested
  const songCounts: Record<string, number> = {};
  requests.forEach((r) => {
    const key = r.song_title.toLowerCase().trim();
    songCounts[key] = (songCounts[key] || 0) + 1;
  });
  const topSongs = Object.entries(songCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  // Badge
  const getBadge = (count: number) => {
    if (count >= 50) return { label: "LEGEND", color: "#FFD700" };
    if (count >= 20) return { label: "VIP", color: "#C084FC" };
    if (count >= 5) return { label: "REGULAR", color: BRAND };
    return { label: "NEWCOMER", color: "#6B7280" };
  };
  const badge = getBadge(requests.length);

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <header className="border-b border-white/5 px-6 py-4 sticky top-0 bg-zinc-950 z-10">
        <div className="flex justify-between items-center max-w-3xl mx-auto">
          <a href="/" className="text-sm font-bold tracking-widest">TMD</a>
          <button onClick={handleSignOut} className="text-xs text-gray-400 hover:text-white">Sign out</button>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-6 py-12 pb-32">

        {/* Profile Hero */}
        <div className="flex items-center gap-4 mb-10">
          <div className="w-16 h-16 rounded-full flex items-center justify-center text-2xl font-black flex-shrink-0" style={{ background: patron?.avatar_color || BRAND }}>
            {displayName ? displayName.charAt(0).toUpperCase() : "?"}
          </div>
          <div>
            <h1 className="text-2xl font-bold">{displayName || "Your Profile"}</h1>
            <span className="text-xs font-bold tracking-widest px-2 py-0.5 rounded-full" style={{ background: badge.color + "22", color: badge.color }}>
              {badge.label}
            </span>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-3 gap-3 mb-10">
          <div className="bg-zinc-900 border border-white/5 rounded-xl p-4 text-center">
            <p className="text-3xl font-black text-white">{requests.length}</p>
            <p className="text-xs text-gray-500 uppercase tracking-widest mt-1">Requested</p>
          </div>
          <div className="bg-zinc-900 border border-white/5 rounded-xl p-4 text-center">
            <p className="text-3xl font-black" style={{ color: BRAND }}>{playedCount}</p>
            <p className="text-xs text-gray-500 uppercase tracking-widest mt-1">Played</p>
          </div>
          <div className="bg-zinc-900 border border-white/5 rounded-xl p-4 text-center">
            <p className="text-3xl font-black text-yellow-400">{pendingCount}</p>
            <p className="text-xs text-gray-500 uppercase tracking-widest mt-1">Pending</p>
          </div>
        </div>

        {/* Favorite DJ */}
        {favDJ && (
          <div className="bg-zinc-900 border border-white/5 rounded-xl p-5 mb-6">
            <p className="text-xs uppercase tracking-widest text-gray-500 mb-3">Your Favorite DJ</p>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-lg font-bold text-white">{favDJ.name}</p>
                <p className="text-xs text-gray-500">{favDJ.count} requests sent</p>
              </div>
              
                href={"/dj/" + favDJ.slug}
                className="px-4 py-2 rounded font-bold text-xs tracking-wider text-white transition"
                style={{ background: BRAND }}
              >
                VIEW &rarr;
              </a>
            </div>
          </div>
        )}

        {/* Top Songs */}
        {topSongs.length > 0 && (
          <div className="bg-zinc-900 border border-white/5 rounded-xl p-5 mb-6">
            <p className="text-xs uppercase tracking-widest text-gray-500 mb-3">Your Most Requested Songs</p>
            <div className="space-y-2">
              {topSongs.map(([song, count], i) => (
                <div key={song} className="flex items-center justify-between py-1.5 border-b border-white/5 last:border-0">
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-gray-600 w-4">{i + 1}</span>
                    <p className="text-sm text-white capitalize">{song}</p>
                  </div>
                  <p className="text-xs text-gray-500">{count}x</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recent Requests */}
        <div className="bg-zinc-900 border border-white/5 rounded-xl p-5 mb-6">
          <p className="text-xs uppercase tracking-widest text-gray-500 mb-3">Recent Requests</p>
          {requests.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-sm text-gray-500 mb-2">No requests yet</p>
              <p className="text-xs text-gray-600">Find a live DJ and request a song!</p>
              <a href="/" className="inline-block mt-4 px-6 py-2 rounded font-bold text-xs tracking-wider text-white" style={{ background: BRAND }}>
                FIND A DJ &rarr;
              </a>
            </div>
          ) : (
            <div className="space-y-2">
              {requests.slice(0, 10).map((req) => (
                <div key={req.id} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                  <div>
                    <p className="text-sm font-bold text-white">{req.song_title}</p>
                    {req.djs && <p className="text-xs text-gray-500">@ {req.djs.stage_name}</p>}
                  </div>
                  <span className="text-xs px-2 py-0.5 rounded-full" style={{
                    background: req.status === "played" ? "rgba(0,137,123,0.2)" : req.status === "playing" ? "rgba(250,199,117,0.2)" : "rgba(255,255,255,0.05)",
                    color: req.status === "played" ? BRAND : req.status === "playing" ? "#FAC775" : "#6B7280"
                  }}>
                    {req.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Profile Settings */}
        <div className="bg-zinc-900 border border-white/5 rounded-xl p-5">
          <p className="text-xs uppercase tracking-widest text-gray-500 mb-4">Profile Settings</p>
          <label className="block mb-4">
            <span className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">Display Name</span>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="What should DJs call you?"
              className="w-full bg-zinc-950 border border-white/10 rounded px-4 py-3 text-sm text-white focus:outline-none focus:border-white/30 transition"
            />
          </label>
          {saveMessage && (
            <p className="text-xs mb-3" style={{ color: saveMessage.startsWith("Error") ? "#f87171" : BRAND }}>{saveMessage}</p>
          )}
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-6 py-3 rounded font-bold tracking-wider text-white text-sm transition disabled:opacity-50"
            style={{ background: BRAND }}
          >
            {saving ? "SAVING..." : "SAVE CHANGES"}
          </button>
        </div>

      </div>
    </div>
  );
}

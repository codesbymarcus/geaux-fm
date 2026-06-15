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
  tip_amount?: number;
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
  const [activeTab, setActiveTab] = useState<"activity" | "settings">("activity");

  useEffect(() => {
    async function loadProfile() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { window.location.href = "/signin"; return; }

      const { data: patronData } = await supabase.from("patrons").select("*").eq("id", user.id).single();
      if (patronData) { setPatron(patronData); setDisplayName(patronData.display_name || ""); }

      const { data: reqData } = await supabase
        .from("song_requests")
        .select("*, djs(stage_name, url_slug)")
        .eq("patron_id", user.id)
        .order("created_at", { ascending: false })
        .limit(100);

      if (reqData) setRequests(reqData);
      setLoading(false);
    }
    loadProfile();
  }, []);

  const handleSave = async () => {
    if (!patron) return;
    setSaving(true);
    const { error } = await supabase.from("patrons").update({ display_name: displayName }).eq("id", patron.id);
    setSaving(false);
    if (error) { setSaveMessage("Error: " + error.message); }
    else { setSaveMessage("Saved!"); setTimeout(() => setSaveMessage(""), 3000); }
  };

  const handleSignOut = async () => { await supabase.auth.signOut(); window.location.href = "/"; };

  if (loading) return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center">
      <p className="text-sm text-gray-600 uppercase tracking-widest">Loading...</p>
    </div>
  );

  const playedCount = requests.filter((r) => r.status === "played").length;
  const pendingCount = requests.filter((r) => r.status === "pending" || r.status === "playing").length;
  const totalTipped = requests.reduce((sum, r) => sum + (r.tip_amount || 0), 0);

  const djCounts: Record<string, { name: string; slug: string; count: number }> = {};
  requests.forEach((r) => {
    if (r.djs) {
      if (!djCounts[r.dj_id]) djCounts[r.dj_id] = { name: r.djs.stage_name, slug: r.djs.url_slug, count: 0 };
      djCounts[r.dj_id].count++;
    }
  });
  const favDJ = Object.values(djCounts).sort((a, b) => b.count - a.count)[0];

  const songCounts: Record<string, { title: string; count: number }> = {};
  requests.forEach((r) => {
    const key = r.song_title.toLowerCase().trim();
    if (!songCounts[key]) songCounts[key] = { title: r.song_title, count: 0 };
    songCounts[key].count++;
  });
  const topSongs = Object.values(songCounts).sort((a, b) => b.count - a.count).slice(0, 5);

  const getBadge = (count: number) => {
    if (count >= 50) return { label: "LEGEND", color: "#FFD700" };
    if (count >= 20) return { label: "VIP", color: "#C084FC" };
    if (count >= 5) return { label: "REGULAR", color: BRAND };
    return { label: "NEWCOMER", color: "#6B7280" };
  };
  const badge = getBadge(requests.length);

  const initials = displayName ? displayName.split(" ").map(w => w[0]).join("").toUpperCase().slice(0,2) : "?";

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <header className="border-b border-white/5 px-6 py-4 sticky top-0 bg-black z-20">
        <div className="flex justify-between items-center max-w-2xl mx-auto">
          <a href="/" className="text-xs font-black tracking-[0.3em] uppercase">T·M·D</a>
          <button onClick={handleSignOut} className="text-xs text-gray-600 hover:text-white transition">Sign out</button>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-6 py-8 pb-24">

        {/* Profile Hero */}
        <div className="flex items-center gap-5 mb-8">
          <div className="w-20 h-20 rounded-2xl flex items-center justify-center text-2xl font-black flex-shrink-0"
            style={{ background: patron?.avatar_color || "rgba(0,137,123,0.3)", color: BRAND }}>
            {initials}
          </div>
          <div>
            <h1 className="text-2xl font-black text-white mb-1">{displayName || "Your Profile"}</h1>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black tracking-widest px-3 py-1 rounded-full"
                style={{ background: badge.color + "22", color: badge.color, border: "1px solid " + badge.color + "44" }}>
                {badge.label}
              </span>
              {totalTipped > 0 && (
                <span className="text-xs font-black tracking-widest px-3 py-1 rounded-full"
                  style={{ background: "rgba(0,137,123,0.15)", color: BRAND, border: "1px solid rgba(0,137,123,0.3)" }}>
                  ${totalTipped.toFixed(2)} tipped
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3 mb-8">
          {[
            { label: "Requests", value: requests.length, color: "white" },
            { label: "Played", value: playedCount, color: BRAND },
            { label: "Pending", value: pendingCount, color: "#FAC775" },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl p-4 text-center"
              style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <p className="text-3xl font-black mb-1" style={{ color: s.color }}>{s.value}</p>
              <p className="text-xs uppercase tracking-widest text-gray-600">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex gap-0 border-b border-white/5 mb-6">
          {(["activity", "settings"] as const).map((tab) => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              className="px-5 py-3 text-xs font-black uppercase tracking-widest transition capitalize"
              style={{ color: activeTab === tab ? "white" : "#4B5563", borderBottom: activeTab === tab ? "2px solid #00897B" : "2px solid transparent" }}>
              {tab}
            </button>
          ))}
        </div>

        {activeTab === "activity" && (
          <div className="space-y-5">
            {/* Favorite DJ */}
            {favDJ && (
              <div className="rounded-2xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
                <p className="text-xs uppercase tracking-widest text-gray-600 mb-4">Your Favorite DJ</p>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm"
                      style={{ background: "rgba(0,137,123,0.2)", color: BRAND }}>
                      {favDJ.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="font-black text-white">{favDJ.name}</p>
                      <p className="text-xs text-gray-600">{favDJ.count} requests sent</p>
                    </div>
                  </div>
                  <a href={"/dj/" + favDJ.slug}
                    className="px-4 py-2 rounded-xl font-black text-xs tracking-widest uppercase text-white transition"
                    style={{ background: BRAND }}>
                    GO →
                  </a>
                </div>
              </div>
            )}

            {/* Top Songs */}
            {topSongs.length > 0 && (
              <div className="rounded-2xl overflow-hidden" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
                <p className="text-xs uppercase tracking-widest text-gray-600 px-5 pt-5 pb-3">Most Requested Songs</p>
                <div className="divide-y divide-white/5">
                  {topSongs.map((s, i) => (
                    <div key={s.title} className="flex items-center justify-between px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-black text-gray-700 w-4">#{i+1}</span>
                        <p className="text-sm font-black text-white">{s.title}</p>
                      </div>
                      <span className="text-xs font-black" style={{ color: BRAND }}>{s.count}x</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Recent Requests */}
            <div className="rounded-2xl overflow-hidden" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <p className="text-xs uppercase tracking-widest text-gray-600 px-5 pt-5 pb-3">Recent Requests</p>
              {requests.length === 0 ? (
                <div className="text-center py-10 px-5">
                  <p className="text-sm text-gray-600 mb-2">No requests yet</p>
                  <p className="text-xs text-gray-700 mb-4">Find a live DJ and request a song</p>
                  <a href="/" className="px-5 py-2.5 rounded-xl font-black text-xs tracking-widest uppercase text-white inline-block"
                    style={{ background: BRAND }}>
                    FIND A DJ
                  </a>
                </div>
              ) : (
                <div className="divide-y divide-white/5 max-h-80 overflow-y-auto">
                  {requests.map((req) => (
                    <div key={req.id} className="flex items-center justify-between px-5 py-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-black text-white truncate">{req.song_title}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          {req.djs && <p className="text-xs text-gray-600 truncate">@ {req.djs.stage_name}</p>}
                          <p className="text-xs text-gray-700">{new Date(req.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 ml-2 flex-shrink-0">
                        {(req.tip_amount || 0) > 0 && (
                          <span className="text-xs font-black" style={{ color: BRAND }}>${req.tip_amount}</span>
                        )}
                        <span className="text-xs px-2 py-0.5 rounded-full" style={{
                          background: req.status === "played" ? "rgba(0,137,123,0.15)" : req.status === "playing" ? "rgba(250,199,117,0.15)" : req.status === "declined" ? "rgba(248,113,113,0.15)" : "rgba(255,255,255,0.05)",
                          color: req.status === "played" ? BRAND : req.status === "playing" ? "#FAC775" : req.status === "declined" ? "#f87171" : "#6B7280"
                        }}>
                          {req.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "settings" && (
          <div className="space-y-5">
            <div className="rounded-2xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <p className="text-xs uppercase tracking-widest text-gray-600 mb-4">Display Name</p>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="What should DJs call you?"
                className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition mb-4"
              />
              {saveMessage && (
                <p className="text-xs mb-3" style={{ color: saveMessage.startsWith("Error") ? "#f87171" : BRAND }}>{saveMessage}</p>
              )}
              <button onClick={handleSave} disabled={saving}
                className="w-full py-3.5 rounded-xl font-black tracking-widest text-white text-sm transition disabled:opacity-50"
                style={{ background: BRAND }}>
                {saving ? "SAVING..." : "SAVE CHANGES"}
              </button>
            </div>

            <div className="rounded-2xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <p className="text-xs uppercase tracking-widest text-gray-600 mb-4">Account</p>
              <button onClick={handleSignOut} className="text-xs font-black text-red-500 hover:text-red-400 tracking-wider uppercase transition">
                Sign Out
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom CTA */}
      <div className="fixed bottom-0 left-0 right-0 bg-black border-t border-white/5 px-6 py-4">
        <div className="max-w-2xl mx-auto">
          <a href="/" className="block w-full py-3.5 rounded-xl font-black text-sm tracking-widest uppercase text-white text-center transition"
            style={{ background: BRAND }}>
            ♪ FIND A LIVE DJ
          </a>
        </div>
      </div>
    </div>
  );
}

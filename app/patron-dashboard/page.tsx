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
  created_at: string;
};

type LiveDJ = {
  id: string;
  stage_name: string;
  url_slug: string;
  current_venue: string | null;
  avatar_url: string | null;
  now_playing: string | null;
};

const BADGES = [
  { label: "NEWCOMER", min: 0, max: 4, color: "#6B7280", next: 5 },
  { label: "REGULAR", min: 5, max: 19, color: BRAND, next: 20 },
  { label: "VIP", min: 20, max: 49, color: "#C084FC", next: 50 },
  { label: "LEGEND", min: 50, max: Infinity, color: "#FFD700", next: null },
];

export default function PatronDashboard() {
  const [loading, setLoading] = useState(true);
  const [patron, setPatron] = useState<PatronProfile | null>(null);
  const [requests, setRequests] = useState<SongRequest[]>([]);
  const [liveDJs, setLiveDJs] = useState<LiveDJ[]>([]);
  const [displayName, setDisplayName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [activeTab, setActiveTab] = useState<"activity" | "explore" | "settings">("activity");
  const [sendingReceipt, setSendingReceipt] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 10;
  const [receiptMessage, setReceiptMessage] = useState("");
  const [receiptMonth, setReceiptMonth] = useState(() => {
    const now = new Date();
    return now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
  });

  useEffect(() => {
    async function loadProfile() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { window.location.href = "/signin"; return; }

      const { data: patronData } = await supabase.from("patrons").select("*").eq("id", user.id).single();
      if (patronData) { setPatron(patronData); setDisplayName(patronData.display_name || ""); }

      const { data: reqData } = await supabase
        .from("song_requests").select("*, djs(stage_name, url_slug)")
        .eq("patron_id", user.id).order("created_at", { ascending: false }).limit(100);
      if (reqData) setRequests(reqData);

      const { data: djData } = await supabase.from("djs").select("id,stage_name,url_slug,current_venue,avatar_url,now_playing").eq("is_live", true).limit(5);
      if (djData) setLiveDJs(djData);

      setLoading(false);
    }
    loadProfile();
  }, []);

  useEffect(() => {
    if (!patron) return;
    const patronId = patron.id;
    const channel = supabase
      .channel("patron_requests_realtime")
      .on("postgres_changes", {
        event: "UPDATE", schema: "public", table: "song_requests"
      }, (payload) => {
        const updated = payload.new as SongRequest;
        setRequests(prev => prev.map(r => r.id === updated.id ? { ...r, status: updated.status } : r));
      })
      .subscribe();
    const poll = setInterval(async () => {
      const { data } = await supabase
        .from("song_requests")
        .select("*, djs(stage_name, url_slug)")
        .eq("patron_id", patronId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (data) setRequests(data);
      // Also refresh live DJs
      const { data: djData } = await supabase.from("djs").select("id,stage_name,url_slug,current_venue,avatar_url,now_playing").eq("is_live", true).limit(5);
      if (djData) setLiveDJs(djData);
    }, 2000);
    return () => { supabase.removeChannel(channel); clearInterval(poll); };
  }, [patron]);

  const handleReceiptRequest = async () => {
    if (!patron) return;
    setSendingReceipt(true);
    setReceiptMessage("");
    const { data: { user } } = await supabase.auth.getUser();
    if (!user?.email) { setReceiptMessage("No email on file."); setSendingReceipt(false); return; }
    const [year, month] = receiptMonth.split("-");
    const startDate = new Date(parseInt(year), parseInt(month) - 1, 1).toISOString();
    const endDate = new Date(parseInt(year), parseInt(month), 1).toISOString();
    const { data: monthRequests } = await supabase
      .from("song_requests")
      .select("*, djs(stage_name)")
      .eq("patron_id", patron.id)
      .gt("created_at", startDate)
      .lt("created_at", endDate)
      .order("created_at", { ascending: false });
    const tippedRequests = (monthRequests || []).filter(r => (r.tip_amount || 0) > 0);
    const total = tippedRequests.reduce((sum: number, r: any) => sum + (r.tip_amount || 0), 0);
    if (tippedRequests.length === 0) {
      setReceiptMessage("No tips found for " + new Date(parseInt(year), parseInt(month)-1).toLocaleDateString("en-US", { month: "long", year: "numeric" }));
      setSendingReceipt(false);
      return;
    }
    const monthName = new Date(parseInt(year), parseInt(month)-1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
    const lines = tippedRequests.map((r: any) => r.song_title + " @ " + (r.djs?.stage_name || "DJ") + " — $" + r.tip_amount).join("%0A");
    const subject = "TMD Receipt — " + monthName;
    const body = "Your TMD tip receipt for " + monthName + "%0A%0A" + lines + "%0A%0ATotal: $" + total.toFixed(2) + "%0A%0AThank you for supporting live DJs!";
    window.location.href = "mailto:" + user.email + "?subject=" + subject + "&body=" + body;
    setReceiptMessage("Opening your email app...");
    setSendingReceipt(false);
  };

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

  const playedCount = requests.filter(r => r.status === "played").length;
  const pendingCount = requests.filter(r => r.status === "pending" || r.status === "playing").length;
  const totalTipped = requests.reduce((sum, r) => sum + (r.tip_amount || 0), 0);
  const totalCount = requests.length;

  const badge = BADGES.find(b => totalCount >= b.min && totalCount <= b.max) || BADGES[0];
  const progress = badge.next ? Math.min(100, ((totalCount - badge.min) / (badge.next - badge.min)) * 100) : 100;

  const djCounts: Record<string, { name: string; slug: string; count: number; avatar?: string }> = {};
  requests.forEach(r => {
    if (r.djs) {
      if (!djCounts[r.dj_id]) djCounts[r.dj_id] = { name: r.djs.stage_name, slug: r.djs.url_slug, count: 0 };
      djCounts[r.dj_id].count++;
    }
  });
  const topDJs = Object.values(djCounts).sort((a, b) => b.count - a.count).slice(0, 3);
  const favDJ = topDJs[0];

  const initials = displayName ? displayName.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2) : "?";

  return (
    <div className="min-h-screen bg-black text-white">
      <style>{`@keyframes pulse-glow { 0%,100%{opacity:1}50%{opacity:0.4} }`}</style>

      {/* Header */}
      <header className="border-b border-white/5 px-6 py-4 sticky top-0 bg-black z-20">
        <div className="flex justify-between items-center max-w-2xl mx-auto">
          <a href="/" className="text-xs font-black tracking-[0.3em] uppercase">T·M·D</a>
          <a href="/" className="text-xs font-bold text-gray-600 hover:text-white transition">← Home</a>
          <button onClick={handleSignOut} className="text-xs text-gray-600 hover:text-white transition">Sign out</button>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-6 py-8 pb-28">

        {/* Hero */}
        <div className="rounded-2xl p-6 mb-6" style={{ background: "linear-gradient(135deg, rgba(0,137,123,0.15) 0%, rgba(0,0,0,0.8) 100%)", border: "1px solid rgba(0,137,123,0.25)" }}>
          <div className="flex items-center gap-4 mb-5">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-xl font-black flex-shrink-0"
              style={{ background: patron?.avatar_color || "rgba(0,137,123,0.4)", color: "white" }}>
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-xl font-black text-white truncate">{displayName || "Your Profile"}</h1>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs font-black px-2.5 py-1 rounded-full"
                  style={{ background: badge.color + "22", color: badge.color, border: "1px solid " + badge.color + "44" }}>
                  {badge.label}
                </span>
                {badge.next && (
                  <span className="text-xs text-gray-600">{badge.next - totalCount} to {BADGES[BADGES.indexOf(badge) + 1]?.label}</span>
                )}
              </div>
            </div>
          </div>
          {/* Progress bar */}
          <div className="w-full rounded-full overflow-hidden mb-1" style={{ background: "rgba(255,255,255,0.06)", height: "4px" }}>
            <div className="h-full rounded-full transition-all" style={{ background: badge.color, width: progress + "%" }} />
          </div>
          <div className="flex justify-between">
            <span className="text-xs text-gray-700">{badge.label}</span>
            {badge.next && <span className="text-xs text-gray-700">{BADGES[BADGES.indexOf(badge) + 1]?.label} at {badge.next} requests</span>}
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-4 gap-3 mb-6">
          {[
            { label: "Requests", value: totalCount, color: "white" },
            { label: "Played", value: playedCount, color: BRAND },
            { label: "Pending", value: pendingCount, color: "#FAC775" },
          ].map(s => (
            <div key={s.label} className="rounded-xl p-3 text-center" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
              <p className="text-xl font-black mb-0.5" style={{ color: s.color }}>{s.value}</p>
              <p className="text-xs uppercase tracking-widest text-gray-700" style={{ fontSize: "9px" }}>{s.label}</p>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex gap-0 border-b border-white/5 mb-6">
          {(["activity", "explore", "settings"] as const).map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              className="px-5 py-3 text-xs font-black uppercase tracking-widest transition capitalize"
              style={{ color: activeTab === tab ? "white" : "#4B5563", borderBottom: activeTab === tab ? "2px solid #00897B" : "2px solid transparent" }}>
              {tab}
            </button>
          ))}
        </div>

        {activeTab === "activity" && (
          <div className="space-y-5">

            {/* Live DJs near you */}
            {liveDJs.length > 0 && (
              <div>
                <p className="text-xs uppercase tracking-widest text-gray-600 mb-3">Live Right Now</p>
                <div className="space-y-2">
                  {liveDJs.map(dj => (
                    <a key={dj.id} href={"/dj/" + dj.url_slug}
                      className="flex items-center gap-3 p-4 rounded-2xl transition hover:opacity-80"
                      style={{ background: "rgba(0,137,123,0.08)", border: "1px solid rgba(0,137,123,0.2)" }}>
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm flex-shrink-0"
                        style={{ background: "rgba(0,137,123,0.3)", color: BRAND }}>
                        {dj.avatar_url
                          ? <img src={dj.avatar_url} alt={dj.stage_name} className="w-full h-full object-cover rounded-xl" />
                          : dj.stage_name.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-black text-white truncate">{dj.stage_name}</p>
                        <p className="text-xs truncate" style={{ color: BRAND }}>
                          {dj.current_venue ? "Live at " + dj.current_venue : "Live Now"}
                          {dj.now_playing ? " · " + dj.now_playing : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full" style={{ background: BRAND, animation: "pulse-glow 1.5s ease-in-out infinite" }} />
                        <span className="text-xs font-black" style={{ color: BRAND }}>LIVE</span>
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Favorite DJ */}
            {favDJ && (
              <div className="rounded-2xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
                <p className="text-xs uppercase tracking-widest text-gray-600 mb-4">Your Favorite DJ</p>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl flex items-center justify-center font-black"
                      style={{ background: "rgba(0,137,123,0.2)", color: BRAND }}>
                      {favDJ.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="font-black text-white">{favDJ.name}</p>
                      <p className="text-xs text-gray-600">{favDJ.count} request{favDJ.count !== 1 ? "s" : ""} sent</p>
                    </div>
                  </div>
                  <a href={"/dj/" + favDJ.slug} className="px-4 py-2.5 rounded-xl font-black text-xs tracking-widest uppercase text-white" style={{ background: BRAND }}>
                    GO →
                  </a>
                </div>
                {topDJs.length > 1 && (
                  <div className="mt-4 pt-4 border-t border-white/5 flex gap-2">
                    {topDJs.slice(1).map(dj => (
                      <a key={dj.slug} href={"/dj/" + dj.slug}
                        className="flex-1 py-2 rounded-xl text-center text-xs font-black transition"
                        style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "#9CA3AF" }}>
                        {dj.name}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Recent Requests */}
            <div className="rounded-2xl overflow-hidden" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <p className="text-xs uppercase tracking-widest text-gray-600 px-5 pt-5 pb-3">Your Request History</p>
              {requests.length === 0 ? (
                <div className="text-center py-12 px-5">
                  <p className="text-4xl mb-4">🎵</p>
                  <p className="font-black text-white mb-2">No requests yet</p>
                  <p className="text-xs text-gray-600 mb-6">Find a live DJ and request your first song</p>
                  <a href="/" className="px-6 py-3 rounded-xl font-black text-xs tracking-widest uppercase text-white inline-block" style={{ background: BRAND }}>
                    FIND A DJ
                  </a>
                </div>
              ) : (
                <div className="divide-y divide-white/5 max-h-96 overflow-y-auto">
                  {requests.map(req => (
                    <div key={req.id} className="flex items-center justify-between px-5 py-3.5" style={{ opacity: req.status === "declined" ? 0.35 : 1 }}>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-black truncate" style={{ color: req.status === "declined" ? "#6B7280" : "white", textDecoration: req.status === "declined" ? "line-through" : "none" }}>{req.song_title}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          {req.artist && <p className="text-xs text-gray-600 truncate">{req.artist}</p>}
                          {req.djs && <p className="text-xs text-gray-700">@ {req.djs.stage_name}</p>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 ml-3 flex-shrink-0">

                        {req.status === "played" && (
                          <span className="text-base font-black" style={{ color: BRAND }}>✓</span>
                        )}
                        {req.status === "playing" && (
                          <span className="text-xs px-2 py-0.5 rounded-full font-black" style={{ background: "rgba(250,199,117,0.15)", color: "#FAC775" }}>● now playing</span>
                        )}
                        {req.status === "pending" && (
                          <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(255,255,255,0.05)", color: "#6B7280" }}>in queue</span>
                        )}
                        {req.status === "declined" && (
                          <span className="text-xs" style={{ color: "rgba(255,255,255,0.2)" }}>—</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "explore" && (
          <div>
            <p className="text-xs uppercase tracking-widest text-gray-600 mb-4">Live DJs Right Now</p>
            <div id="globe-container" className="rounded-2xl overflow-hidden" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div style={{ padding: "16px 16px 8px", textAlign: "center" }}>
                <span style={{ color: "#00897B", fontSize: "11px", fontWeight: 900, letterSpacing: ".2em", textTransform: "uppercase" }}>● Live DJs Worldwide</span>
              </div>
              <canvas id="tmd-globe" width="340" height="340" style={{ display: "block", margin: "0 auto", cursor: "grab", touchAction: "none" }}></canvas>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "12px", padding: "8px 16px" }}>
                <button id="zminus" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "white", width: "32px", height: "32px", borderRadius: "50%", fontSize: "18px", cursor: "pointer" }}>−</button>
                <span id="zlabel" style={{ color: "#4B5563", fontSize: "11px", minWidth: "60px", textAlign: "center" }}>World</span>
                <button id="zplus" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "white", width: "32px", height: "32px", borderRadius: "50%", fontSize: "18px", cursor: "pointer" }}>+</button>
              </div>
              <p id="globe-hint" style={{ color: "#4B5563", fontSize: "11px", textAlign: "center", padding: "0 16px 12px" }}>Loading live DJs...</p>
            </div>
            {/* DJ card pops up when pin tapped */}
            <div id="globe-dj-card" style={{ display: "none", background: "rgba(0,137,123,0.08)", border: "1px solid rgba(0,137,123,0.3)", borderRadius: "16px", padding: "16px", marginTop: "12px" }}>
            </div>
            {liveDJs.length > 0 && (
              <div className="mt-4 space-y-2">
                {liveDJs.map(dj => (
                  <a key={dj.id} href={"/dj/" + dj.url_slug}
                    className="flex items-center gap-3 p-4 rounded-2xl transition hover:opacity-80"
                    style={{ background: "rgba(0,137,123,0.06)", border: "1px solid rgba(0,137,123,0.15)" }}>
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm flex-shrink-0"
                      style={{ background: "rgba(0,137,123,0.2)", color: "#00897B" }}>
                      {dj.avatar_url
                        ? <img src={dj.avatar_url} alt={dj.stage_name} className="w-full h-full object-cover rounded-xl" />
                        : dj.stage_name.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-black text-white text-sm truncate">{dj.stage_name}</p>
                      <p className="text-xs truncate" style={{ color: "#00897B" }}>
                        {dj.current_venue ? "Live at " + dj.current_venue : "Live Now"}
                        {dj.now_playing ? " · " + dj.now_playing : ""}
                      </p>
                    </div>
                    <span className="text-xs font-black flex-shrink-0" style={{ color: "#00897B" }}>→</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "settings" && (
          <div className="space-y-5">
            <div className="rounded-2xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <p className="text-xs uppercase tracking-widest text-gray-600 mb-4">Display Name</p>
              <input type="text" value={displayName} onChange={e => setDisplayName(e.target.value)}
                placeholder="What should DJs call you?"
                className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition mb-4" />
              {saveMessage && <p className="text-xs mb-3" style={{ color: saveMessage.startsWith("Error") ? "#f87171" : BRAND }}>{saveMessage}</p>}
              <button onClick={handleSave} disabled={saving}
                className="w-full py-3.5 rounded-xl font-black tracking-widest text-white text-sm transition disabled:opacity-50"
                style={{ background: BRAND }}>
                {saving ? "SAVING..." : "SAVE CHANGES"}
              </button>
            </div>
            <div className="rounded-2xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <p className="text-xs uppercase tracking-widest text-gray-600 mb-4">Monthly Receipt</p>
              <p className="text-xs text-gray-600 mb-4">Request a receipt of your tips for any month — sent to your email.</p>
              <div className="flex gap-2 mb-3">
                <input
                  type="month"
                  value={receiptMonth}
                  onChange={(e) => setReceiptMonth(e.target.value)}
                  className="flex-1 bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition"
                />
                <button onClick={handleReceiptRequest} disabled={sendingReceipt}
                  className="px-5 py-3 rounded-xl font-black text-xs tracking-widest uppercase text-white transition disabled:opacity-50"
                  style={{ background: BRAND }}>
                  {sendingReceipt ? "..." : "EMAIL ME"}
                </button>
              </div>
              {receiptMessage && <p className="text-xs" style={{ color: receiptMessage.includes("No tips") ? "#f87171" : BRAND }}>{receiptMessage}</p>}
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
          <a href="/" className="block w-full py-3.5 rounded-xl font-black text-sm tracking-widest uppercase text-white text-center transition hover:opacity-90"
            style={{ background: BRAND }}>
            ♪ FIND A LIVE DJ
          </a>
        </div>
      </div>
    </div>
  );
}

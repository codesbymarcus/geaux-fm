"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";

type Tip = {
  id: string;
  amount: number;
  created_at: string;
  status: string;
};

type PendingTransfer = {
  id: string;
  amount: number;
  dj_amount: number;
  created_at: string;
  status: string;
};

type SongRequest = {
  id: string;
  song_title: string;
  artist: string | null;
  comment: string | null;
  status: string;
  created_at: string;
  tip_amount?: number;
  patron_id?: string | null;
};

type LoyalPatron = {
  patron_id: string;
  display_name: string | null;
  request_count: number;
  tip_count: number;
};

type StripeStatus = {
  connected: boolean;
  onboardingComplete: boolean;
  payoutsEnabled: boolean;
  requirementsPending?: string[];
};

const BRAND = "#00897B";

export default function DashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [djId, setDjId] = useState<string | null>(null);
  const [djEmail, setDjEmail] = useState<string>("");

  const [stageName, setStageName] = useState("");
  const [urlSlug, setUrlSlug] = useState("");
  const [bio, setBio] = useState("");
  const [isLive, setIsLive] = useState(false);
  const [currentVenue, setCurrentVenue] = useState("");
  const [nowPlaying, setNowPlaying] = useState("");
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

  const [stripeStatus, setStripeStatus] = useState<StripeStatus | null>(null);
  const [stripeBusy, setStripeBusy] = useState(false);

  const [requests, setRequests] = useState<SongRequest[]>([]);
  const [tips, setTips] = useState<Tip[]>([]);
  const [pendingTransfers, setPendingTransfers] = useState<PendingTransfer[]>([]);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [showQRFullscreen, setShowQRFullscreen] = useState(false);
  const [loyalPatrons, setLoyalPatrons] = useState<LoyalPatron[]>([]);
  const [allRequests, setAllRequests] = useState<SongRequest[]>([]);
  const [clearingHistory, setClearingHistory] = useState(false);
  const [requestSearch, setRequestSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [showFilters, setShowFilters] = useState(false);
  const [tipMin, setTipMin] = useState("");
  const [tipMax, setTipMax] = useState("");
  const [selectedRequest, setSelectedRequest] = useState<SongRequest | null>(null);

  const sanitizeSlug = (input: string) => input.toLowerCase().replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-");
  const autoGenerateSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

  useEffect(() => {
    async function loadProfile() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        window.location.href = "/signin";
        return;
      }
      setDjEmail(user.email || "");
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

        try {
          const res = await fetch("/api/stripe/account-status?djId=" + dj.id);
          if (res.ok) {
            const status = await res.json();
            setStripeStatus(status);
          }
        } catch {}

        const { data: reqs } = await supabase
          .from("song_requests")
          .select("*")
          .eq("dj_id", dj.id)
          .in("status", ["pending", "playing"])
          .order("created_at", { ascending: false });
        if (reqs) setRequests(reqs);

        const { data: tipsData } = await supabase
          .from("tips")
          .select("*")
          .eq("dj_id", dj.id)
          .order("created_at", { ascending: false })
          .limit(50);
        if (tipsData) setTips(tipsData);

        const { data: pendingData } = await supabase
          .from("pending_transfers")
          .select("*")
          .eq("dj_id", dj.id)
          .eq("status", "pending");
        if (pendingData) setPendingTransfers(pendingData);

        const { data: allReqData } = await supabase
          .from("song_requests")
          .select("*")
          .eq("dj_id", dj.id)
          .order("created_at", { ascending: false })
          .limit(50);
        if (allReqData) setAllRequests(allReqData);

        // Fetch loyal patrons
        const { data: reqData } = await supabase
          .from("song_requests")
          .select("patron_id, tip_amount, patrons(display_name)")
          .eq("dj_id", dj.id)
          .not("patron_id", "is", null);

        if (reqData) {
          const patronMap: Record<string, LoyalPatron> = {};
          reqData.forEach((r: any) => {
            if (!r.patron_id) return;
            if (!patronMap[r.patron_id]) {
              patronMap[r.patron_id] = {
                patron_id: r.patron_id,
                display_name: r.patrons?.display_name || null,
                request_count: 0,
                tip_count: 0,
              };
            }
            patronMap[r.patron_id].request_count++;
            if (r.tip_amount && r.tip_amount > 0) {
              patronMap[r.patron_id].tip_count += r.tip_amount;
            }
          });
          const sorted = Object.values(patronMap)
            .sort((a, b) => b.request_count - a.request_count)
            .slice(0, 5);
          setLoyalPatrons(sorted);
        }
      }
      setLoading(false);

      const params = new URLSearchParams(window.location.search);
      if (params.get("stripe") === "success") {
        setSaveMessage("Stripe onboarding complete! Checking status...");
        setTimeout(() => setSaveMessage(""), 5000);
        window.history.replaceState({}, "", "/dashboard");
      }
    }
    loadProfile();
  }, []);

  useEffect(() => {
    if (!djId) return;
    const channel = supabase
      .channel("song_requests_realtime")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "song_requests", filter: "dj_id=eq." + djId },
        (payload) => setRequests((prev) => [payload.new as SongRequest, ...prev]))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "song_requests", filter: "dj_id=eq." + djId },
        (payload) => {
          const updated = payload.new as SongRequest;
          setRequests((prev) => {
            if (updated.status === "played" || updated.status === "declined") return prev.filter((r) => r.id !== updated.id);
            return prev.map((r) => (r.id === updated.id ? updated : r));
          });
        })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [djId]);

  const handleToggleLive = () => {
    const goingLive = !isLive;
    setIsLive(goingLive);
    if (goingLive && navigator.geolocation) {
      setGeoStatus("requesting");
      navigator.geolocation.getCurrentPosition(
        (pos) => { setLatitude(pos.coords.latitude); setLongitude(pos.coords.longitude); setGeoStatus("granted"); },
        () => { setGeoStatus("denied"); },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
      );
    }
    if (!goingLive) setGeoStatus("none");
  };

  const handleStripeConnect = async () => {
    if (!djId || !djEmail) return;
    setStripeBusy(true);
    try {
      const res = await fetch("/api/stripe/onboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ djId, email: djEmail, returnUrl: window.location.origin }),
      });
      const data = await res.json();
      if (data.success && data.onboardUrl) {
        window.location.href = data.onboardUrl;
      } else {
        setSaveMessage("Error: " + (data.error || "Could not start Stripe onboarding"));
        setStripeBusy(false);
      }
    } catch {
      setSaveMessage("Error: Could not connect to Stripe");
      setStripeBusy(false);
    }
  };

  const updateRequestStatus = async (id: string, status: string) => {
    await supabase.from("song_requests").update({ status }).eq("id", id);
  };

  const handleAddGenre = () => {
    const trimmed = newGenre.trim();
    if (trimmed && !genres.includes(trimmed)) { setGenres([...genres, trimmed]); setNewGenre(""); }
  };

  const handleRemoveGenre = (genre: string) => { setGenres(genres.filter((g) => g !== genre)); };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !djId) return;
    setUploadingAvatar(true);
    const ext = file.name.split(".").pop();
    const path = djId + "/avatar." + ext;
    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(path, file, { upsert: true });
    if (uploadError) {
      setSaveMessage("Error uploading photo: " + uploadError.message);
      setUploadingAvatar(false);
      return;
    }
    const { data } = supabase.storage.from("avatars").getPublicUrl(path);
    const url = data.publicUrl + "?t=" + Date.now();
    await supabase.from("djs").update({ avatar_url: url }).eq("id", djId);
    setAvatarUrl(url);
    setUploadingAvatar(false);
    setSaveMessage("Photo updated!");
    setTimeout(() => setSaveMessage(""), 3000);
  };

  const handleClearHistory = async () => {
    if (!djId) return;
    const confirmed = window.confirm("Are you sure you want to clear your request history? This cannot be undone.");
    if (!confirmed) return;
    setClearingHistory(true);
    await supabase
      .from("song_requests")
      .delete()
      .eq("dj_id", djId)
      .in("status", ["played", "declined"]);
    setAllRequests((prev) => prev.filter((r) => r.status !== "played" && r.status !== "declined"));
    setClearingHistory(false);
    setSaveMessage("Request history cleared.");
    setTimeout(() => setSaveMessage(""), 3000);
  };

  const handleSave = async () => {
    if (!djId) { setSaveMessage("Error: No DJ ID loaded"); return; }
    if (!urlSlug.trim()) { setSaveMessage("Error: URL handle is required"); return; }
    setSaving(true);
    setSaveMessage("Saving...");

    const updatePayload: Record<string, unknown> = {
      stage_name: stageName, url_slug: urlSlug.toLowerCase(), bio, is_live: isLive, now_playing: isLive ? nowPlaying : '',
      current_venue: currentVenue, genres, instagram, tiktok, soundcloud, spotify, facebook, youtube,
    };

    if (isLive && latitude !== null && longitude !== null) {
      updatePayload.latitude = latitude;
      updatePayload.longitude = longitude;
      updatePayload.location_updated_at = new Date().toISOString();
    }

    const { data, error } = await supabase.from("djs").update(updatePayload).eq("id", djId).select();
    setSaving(false);
    if (error) {
      setSaveMessage(error.message.includes("duplicate") ? "Error: That URL is already taken" : "Error: " + error.message);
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
  const totalEarned = tips.reduce((sum, t) => sum + t.amount, 0);
  const pendingAmount = pendingTransfers.reduce((sum, t) => sum + t.dj_amount, 0);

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
        <p className="text-sm text-gray-500 mb-8">Manage your profile, go live, and update your info.</p>

        {/* Earnings Hero Card */}
        <div className="rounded-2xl p-6 mb-6 relative overflow-hidden" style={{ background: "linear-gradient(135deg, rgba(0,137,123,0.25) 0%, rgba(0,137,123,0.05) 100%)", border: "1px solid rgba(0,137,123,0.4)" }}>
          <p className="text-xs uppercase tracking-widest text-gray-400 mb-1">Total Tips Earned</p>
          <p className="text-5xl font-bold text-white mb-1">${(totalEarned / 100).toFixed(2)}</p>
          <p className="text-xs mb-4" style={{ color: "rgba(0,137,123,0.8)" }}>{tips.length} tip{tips.length !== 1 ? "s" : ""} received</p>
          {tips.length > 0 && (
            <div className="space-y-2">
              {tips.slice(0, 3).map((tip) => (
                <div key={tip.id} className="flex justify-between items-center py-1.5 border-b border-white/5 last:border-0">
                  <p className="text-xs text-gray-500">{new Date(tip.created_at).toLocaleDateString()}</p>
                  <p className="text-sm font-bold text-white">${(tip.amount / 100).toFixed(2)}</p>
                </div>
              ))}
            </div>
          )}
          {tips.length === 0 && (
            <p className="text-xs text-gray-500">Share your profile link to start earning tips 💸</p>
          )}
        </div>

        {/* Pending Transfer Warning */}
        {pendingTransfers.length > 0 && (
          <div className="rounded-2xl p-5 mb-8" style={{ background: "rgba(250,199,117,0.1)", border: "1px solid rgba(250,199,117,0.4)" }}>
            <p className="font-bold text-white mb-1">💸 You&apos;ve got money waiting!</p>
            <p className="text-sm text-gray-300 mb-3">Someone tipped you but you haven&apos;t connected your bank yet. Don&apos;t leave your bread, your paper, your dough, your pesos, your chicken on the table — connect now and get paid.</p>
            <p className="text-xs text-yellow-300 mb-4">Amount waiting: ${(pendingAmount / 100).toFixed(2)}</p>
            <button
              onClick={handleStripeConnect}
              disabled={stripeBusy}
              className="px-6 py-2 rounded font-bold tracking-wider text-black text-sm transition disabled:opacity-50"
              style={{ background: "#FAC775" }}
            >
              {stripeBusy ? "OPENING..." : "CONNECT BANK NOW →"}
            </button>
          </div>
        )}

        {loyalPatrons.length > 0 && (
          <section className="mb-12">
            <h2 className="text-xs uppercase tracking-widest text-gray-500 mb-4">Your Loyal Patrons</h2>
            <div className="bg-zinc-900 border border-white/5 rounded p-6">
              <p className="text-xs text-gray-500 mb-4">These are your regulars — show them some love tonight.</p>
              <div className="space-y-3">
                {loyalPatrons.map((p, i) => (
                  <div key={p.patron_id} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-black flex-shrink-0" style={{ background: "rgba(0,137,123,0.3)", color: BRAND }}>
                        {p.display_name ? p.display_name.charAt(0).toUpperCase() : "?"}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">{p.display_name || "Anonymous"}</p>
                        <p className="text-xs text-gray-500">
                          {p.request_count} request{p.request_count !== 1 ? "s" : ""}
                          {p.tip_count > 0 && <span style={{ color: BRAND }}> · ${p.tip_count.toFixed(2)} tipped</span>}
                        </p>
                      </div>
                    </div>
                    {i === 0 && (
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(250,199,117,0.2)", color: "#FAC775" }}>TOP FAN</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {isLive && (
          <section className="mb-12">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xs uppercase tracking-widest text-gray-500">Incoming Requests</h2>
              {pendingCount > 0 && (
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: BRAND }} />
                  <span className="text-xs uppercase tracking-widest font-bold" style={{ color: BRAND }}>{pendingCount} new</span>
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
                    <div key={req.id} className="border rounded p-4" style={{ borderColor: req.status === "playing" ? "rgba(0, 137, 123, 0.4)" : "rgba(255, 255, 255, 0.1)", background: req.status === "playing" ? "rgba(0, 137, 123, 0.05)" : "#0a0a0a" }}>
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex-1">
                          <p className="text-base font-bold">{req.song_title}</p>
                          {req.artist && <p className="text-sm text-gray-400">{req.artist}</p>}
                          {req.comment && <p className="text-xs text-gray-500 italic mt-2">&quot;{req.comment}&quot;</p>}
                        </div>
                        <div className="text-right ml-4">
                          <p className="text-xs text-gray-500">{formatTimeAgo(req.created_at)}</p>
                          {req.status === "playing" && (
                            <span className="inline-block mt-2 text-xs uppercase tracking-widest font-bold" style={{ color: BRAND }}>● Playing</span>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2 mt-4">
                        {req.status === "pending" && (
                          <button onClick={() => updateRequestStatus(req.id, "playing")} className="flex-1 text-xs font-bold tracking-wider py-2 rounded transition" style={{ background: "rgba(0, 137, 123, 0.2)", border: "1px solid rgba(0, 137, 123, 0.4)", color: BRAND }}>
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
          <h2 className="text-xs uppercase tracking-widest text-gray-500 mb-4">Payouts</h2>
          <div className="bg-zinc-900 border border-white/5 rounded p-6">
            {!stripeStatus || !stripeStatus.connected ? (
              <>
                <p className="text-sm font-bold mb-1">Connect your bank to receive tips</p>
                <p className="text-xs text-gray-500 mb-4">Stripe handles all verification and payouts. Takes about 5 minutes.</p>
                <button onClick={handleStripeConnect} disabled={stripeBusy} className="text-white font-bold tracking-wider text-sm py-3 px-6 rounded transition disabled:opacity-50" style={{ background: BRAND }}>
                  {stripeBusy ? "STARTING..." : "CONNECT BANK ACCOUNT →"}
                </button>
              </>
            ) : stripeStatus.payoutsEnabled ? (
              <>
                <div className="flex items-center gap-2 mb-2">
                  <span className="w-2 h-2 rounded-full" style={{ background: BRAND }} />
                  <p className="text-sm font-bold" style={{ color: BRAND }}>Connected & ready</p>
                </div>
                <p className="text-xs text-gray-500">You can receive tips. Funds payout to your bank on a rolling schedule.</p>
              </>
            ) : stripeStatus.onboardingComplete ? (
              <>
                <div className="flex items-center gap-2 mb-2">
                  <span className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse" />
                  <p className="text-sm font-bold text-yellow-400">Verification pending</p>
                </div>
                <p className="text-xs text-gray-500 mb-4">Stripe is reviewing your info. This usually takes a few minutes to a few days.</p>
                <button onClick={handleStripeConnect} disabled={stripeBusy} className="bg-white/5 border border-white/10 text-gray-300 text-xs font-bold tracking-wider py-2 px-4 rounded hover:bg-white/10 transition disabled:opacity-50">
                  {stripeBusy ? "..." : "VIEW DETAILS"}
                </button>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2 mb-2">
                  <span className="w-2 h-2 bg-yellow-400 rounded-full" />
                  <p className="text-sm font-bold text-yellow-400">Onboarding incomplete</p>
                </div>
                <p className="text-xs text-gray-500 mb-4">You started Stripe onboarding but didn&apos;t finish. Pick up where you left off.</p>
                <button onClick={handleStripeConnect} disabled={stripeBusy} className="text-white font-bold tracking-wider text-sm py-3 px-6 rounded transition disabled:opacity-50" style={{ background: BRAND }}>
                  {stripeBusy ? "OPENING..." : "FINISH ONBOARDING →"}
                </button>
              </>
            )}
          </div>
        </section>

        <section className="mb-12">
          <h2 className="text-xs uppercase tracking-widest text-gray-500 mb-4">Live Status</h2>
          <div className="bg-zinc-900 border border-white/5 rounded p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-sm font-bold mb-1">{isLive ? "You are LIVE" : "You are off stage"}</p>
                <p className="text-xs text-gray-500">{isLive ? "Patrons can request songs and tip you" : "Toggle on when you start your set"}</p>
              </div>
              <button onClick={handleToggleLive} className="relative w-14 h-7 rounded-full transition" style={{ background: isLive ? BRAND : "#3f3f46" }}>
                <span className={"absolute top-1 w-5 h-5 rounded-full bg-white transition " + (isLive ? "left-8" : "left-1")} />
              </button>
            </div>
            {isLive && (
              <div className="mb-4 flex items-center gap-2 text-xs">
                {geoStatus === "requesting" && (<><span className="w-1.5 h-1.5 bg-yellow-400 rounded-full animate-pulse" /><span className="text-yellow-400">Getting your location...</span></>)}
                {geoStatus === "granted" && (<><span className="w-1.5 h-1.5 rounded-full" style={{ background: BRAND }} /><span style={{ color: BRAND }}>Location ON · Patrons nearby can find you</span></>)}
                {geoStatus === "denied" && (<><span className="w-1.5 h-1.5 bg-gray-500 rounded-full" /><span className="text-gray-400">Location OFF · Patrons need your direct link</span></>)}
                {geoStatus === "none" && (<><span className="w-1.5 h-1.5 bg-gray-500 rounded-full" /><span className="text-gray-400">Toggle live to enable location</span></>)}
              </div>
            )}
            <label className="block">
              <span className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">Current Venue</span>
              <input type="text" value={currentVenue} onChange={(e) => setCurrentVenue(e.target.value)} placeholder="e.g. Dahlia Lounge" className="w-full bg-zinc-950 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none focus:border-white/30 transition" />
            </label>
            {isLive && (
              <label className="block">
                <span className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">Now Playing</span>
                <input
                  type="text"
                  value={nowPlaying}
                  onChange={(e) => setNowPlaying(e.target.value)}
                  placeholder="e.g. Levels — Avicii"
                  className="w-full bg-zinc-950 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none focus:border-white/30 transition"
                />
                <p className="text-xs text-gray-600 mt-1">Shows live on your profile. Clears when you go offline.</p>
              </label>
            )}
          </div>
        </section>

        <section className="mb-12">
          <h2 className="text-xs uppercase tracking-widest text-gray-500 mb-4">Profile</h2>
          <div className="bg-zinc-900 border border-white/5 rounded p-6 space-y-4">
            <div className="flex items-center gap-4">
              <div className="relative flex-shrink-0">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="Profile" className="w-20 h-20 rounded-full object-cover border-2 border-white/10" />
                ) : (
                  <div className="w-20 h-20 rounded-full bg-zinc-800 border-2 border-white/10 flex items-center justify-center text-2xl font-black text-gray-600">
                    {stageName ? stageName.charAt(0).toUpperCase() : "?"}
                  </div>
                )}
              </div>
              <div>
                <p className="text-sm font-bold mb-1">Profile Photo</p>
                <p className="text-xs text-gray-500 mb-2">Shown on your DJ profile page</p>
                <label className="cursor-pointer">
                  <span className="text-xs font-bold tracking-wider px-4 py-2 rounded transition" style={{ background: uploadingAvatar ? "#333" : BRAND, color: "white" }}>
                    {uploadingAvatar ? "UPLOADING..." : "UPLOAD PHOTO"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleAvatarUpload}
                    disabled={uploadingAvatar}
                  />
                </label>
              </div>
            </div>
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
          <h2 className="text-xs uppercase tracking-widest text-gray-500 mb-4">Your QR Code</h2>
          <div className="bg-zinc-900 border border-white/5 rounded p-6">
            <p className="text-xs text-gray-500 mb-4">Display this at your gig — patrons scan it to request songs and tip you instantly.</p>
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="bg-white p-4 rounded-xl flex-shrink-0">
                <QRCodeSVG
                  value={"https://thats-my-dj.vercel.app/dj/" + urlSlug}
                  size={160}
                  bgColor="#ffffff"
                  fgColor="#000000"
                  level="H"
                />
              </div>
              <div>
                <p className="text-sm font-bold mb-1">godj.app/dj/{urlSlug}</p>
                <p className="text-xs text-gray-500 mb-4">Share this link or let patrons scan the QR code</p>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText("https://thats-my-dj.vercel.app/dj/" + urlSlug);
                    setSaveMessage("Link copied!");
                    setTimeout(() => setSaveMessage(""), 2000);
                  }}
                  className="text-xs font-bold tracking-wider px-4 py-2 rounded transition text-white"
                  style={{ background: BRAND }}
                >
                  COPY LINK
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="mb-12">
          <h2 className="text-xs uppercase tracking-widest text-gray-500 mb-4">Tips History</h2>
          <div className="bg-zinc-900 border border-white/5 rounded p-6">
            {tips.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-4">No tips yet</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {tips.map((tip) => (
                  <div key={tip.id} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                    <div>
                      <p className="text-sm font-bold text-white">${(tip.amount / 100).toFixed(2)}</p>
                      <p className="text-xs text-gray-500">{new Date(tip.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}</p>
                    </div>
                    <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(0,137,123,0.2)", color: "#00897B" }}>Received</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="mb-12">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs uppercase tracking-widest text-gray-500">Request History</h2>
            {allRequests.length > 0 && (
              <button
                onClick={handleClearHistory}
                disabled={clearingHistory}
                className="text-xs text-red-400 hover:text-red-300 font-bold tracking-wider transition disabled:opacity-50"
              >
                {clearingHistory ? "CLEARING..." : "CLEAR HISTORY"}
              </button>
            )}
          </div>
          <div className="bg-zinc-900 border border-white/5 rounded p-6">
            {/* Search */}
            <input
              type="text"
              value={requestSearch}
              onChange={(e) => setRequestSearch(e.target.value)}
              placeholder="Search songs, artists..."
              className="w-full bg-zinc-950 border border-white/10 rounded px-4 py-2.5 text-sm text-white focus:outline-none focus:border-white/30 transition mb-3"
            />

            {/* Filter toggle */}
            <div className="flex items-center justify-between mb-3">
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="flex items-center gap-2 text-xs font-bold tracking-wider transition"
                style={{ color: showFilters ? "#00897B" : "#6B7280" }}
              >
                <span>{showFilters ? "▲" : "▼"}</span>
                FILTERS
                {(filterStatus !== "all" || tipMin || tipMax) && (
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: "#00897B" }} />
                )}
              </button>
              {(filterStatus !== "all" || tipMin || tipMax) && (
                <button
                  onClick={() => { setFilterStatus("all"); setTipMin(""); setTipMax(""); }}
                  className="text-xs text-gray-500 hover:text-white transition"
                >
                  Clear filters
                </button>
              )}
            </div>

            {showFilters && (
              <div className="bg-zinc-950 border border-white/10 rounded-xl p-4 mb-4 space-y-4">
                {/* Status filter */}
                <div>
                  <p className="text-xs uppercase tracking-widest text-gray-500 mb-2">Status</p>
                  <div className="flex flex-wrap gap-2">
                    {["all", "played", "declined", "pending", "playing"].map((s) => (
                      <button
                        key={s}
                        onClick={() => setFilterStatus(s)}
                        className="text-xs px-3 py-1.5 rounded-lg font-bold transition capitalize"
                        style={{
                          background: filterStatus === s ? "#00897B" : "rgba(255,255,255,0.05)",
                          color: filterStatus === s ? "white" : "#6B7280",
                          border: filterStatus === s ? "1px solid #00897B" : "1px solid rgba(255,255,255,0.1)"
                        }}
                      >
                        {s === "all" ? "All" : s.charAt(0).toUpperCase() + s.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Tip range filter */}
                <div>
                  <p className="text-xs uppercase tracking-widest text-gray-500 mb-2">Tip Range</p>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center bg-zinc-900 border border-white/10 rounded-lg overflow-hidden flex-1">
                      <span className="pl-3 text-gray-500 text-sm">$</span>
                      <input
                        type="number"
                        min="0"
                        value={tipMin}
                        onChange={(e) => setTipMin(e.target.value)}
                        placeholder="Min"
                        className="flex-1 bg-transparent px-2 py-2 text-sm text-white focus:outline-none"
                      />
                    </div>
                    <span className="text-gray-500 text-xs font-bold">TO</span>
                    <div className="flex items-center bg-zinc-900 border border-white/10 rounded-lg overflow-hidden flex-1">
                      <span className="pl-3 text-gray-500 text-sm">$</span>
                      <input
                        type="number"
                        min="0"
                        value={tipMax}
                        onChange={(e) => setTipMax(e.target.value)}
                        placeholder="Max"
                        className="flex-1 bg-transparent px-2 py-2 text-sm text-white focus:outline-none"
                      />
                    </div>
                  </div>
                  <p className="text-xs text-gray-600 mt-1">Leave blank to show all tip amounts</p>
                </div>
              </div>
            )}

            {allRequests.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-4">No requests yet</p>
            ) : (() => {
              const filtered = allRequests.filter((req) => {
                const matchSearch = requestSearch.trim() === "" ||
                  req.song_title.toLowerCase().includes(requestSearch.toLowerCase()) ||
                  (req.artist && req.artist.toLowerCase().includes(requestSearch.toLowerCase()));
                const matchStatus = filterStatus === "all" || req.status === filterStatus;
                const tip = req.tip_amount ?? 0;
                const min = tipMin !== "" ? parseFloat(tipMin) : null;
                const max = tipMax !== "" ? parseFloat(tipMax) : null;
                const matchTip = (min === null || tip >= min) && (max === null || tip <= max);
                return matchSearch && matchStatus && matchTip;
              });
              return filtered.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">No requests match your filters</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {filtered.map((req) => (
                    <div key={req.id} onClick={() => setSelectedRequest(req)} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0 cursor-pointer hover:bg-white/5 rounded px-2 -mx-2 transition">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-white truncate">{req.song_title}</p>
                        <div className="flex items-center gap-2">
                          {req.artist && <p className="text-xs text-gray-500 truncate">{req.artist}</p>}
                          <p className="text-xs text-gray-600">{new Date(req.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 ml-2 flex-shrink-0">
                        {(req.tip_amount ?? 0) > 0 && (
                          <span className="text-xs font-bold" style={{ color: "#00897B" }}>${req.tip_amount}</span>
                        )}
                        <span className="text-xs px-2 py-0.5 rounded-full" style={{
                          background: req.status === "played" ? "rgba(0,137,123,0.2)" : req.status === "playing" ? "rgba(250,199,117,0.2)" : req.status === "declined" ? "rgba(248,113,113,0.2)" : "rgba(255,255,255,0.05)",
                          color: req.status === "played" ? "#00897B" : req.status === "playing" ? "#FAC775" : req.status === "declined" ? "#f87171" : "#6B7280"
                        }}>
                          {req.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        </section>

        <section className="mb-12">
          <h2 className="text-xs uppercase tracking-widest text-gray-500 mb-4">Socials</h2>
          <div className="bg-zinc-900 border border-white/5 rounded p-6 space-y-4">
            <label className="block"><span className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">Instagram</span><input type="text" value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder="username (no @)" className="w-full bg-zinc-950 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none focus:border-white/30 transition" /></label>
            <label className="block"><span className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">TikTok</span><input type="text" value={tiktok} onChange={(e) => setTiktok(e.target.value)} placeholder="username (no @)" className="w-full bg-zinc-950 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none focus:border-white/30 transition" /></label>
            <label className="block"><span className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">SoundCloud</span><input type="text" value={soundcloud} onChange={(e) => setSoundcloud(e.target.value)} placeholder="username" className="w-full bg-zinc-950 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none focus:border-white/30 transition" /></label>
            <label className="block"><span className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">Spotify</span><input type="text" value={spotify} onChange={(e) => setSpotify(e.target.value)} placeholder="artist ID or username" className="w-full bg-zinc-950 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none focus:border-white/30 transition" /></label>
            <label className="block"><span className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">Facebook</span><input type="text" value={facebook} onChange={(e) => setFacebook(e.target.value)} placeholder="page name" className="w-full bg-zinc-950 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none focus:border-white/30 transition" /></label>
            <label className="block"><span className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">YouTube</span><input type="text" value={youtube} onChange={(e) => setYoutube(e.target.value)} placeholder="@channelname" className="w-full bg-zinc-950 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none focus:border-white/30 transition" /></label>
          </div>
        </section>
      </div>

      {selectedRequest && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4" onClick={() => setSelectedRequest(null)}>
          <div className="bg-zinc-900 border border-white/10 rounded-2xl w-full max-w-sm p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-5">
              <div>
                <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Song Request</p>
                <p className="text-xl font-black text-white">{selectedRequest.song_title}</p>
                {selectedRequest.artist && <p className="text-sm text-gray-400">{selectedRequest.artist}</p>}
              </div>
              <button onClick={() => setSelectedRequest(null)} className="text-gray-500 hover:text-white text-2xl leading-none">x</button>
            </div>

            <div className="space-y-3">
              {selectedRequest.comment && (
                <div className="bg-white/5 rounded-xl p-4">
                  <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Message</p>
                  <p className="text-sm text-white italic">"{selectedRequest.comment}"</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white/5 rounded-xl p-3">
                  <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Tip</p>
                  <p className="text-lg font-black" style={{ color: (selectedRequest.tip_amount ?? 0) > 0 ? "#00897B" : "#6B7280" }}>
                    {(selectedRequest.tip_amount ?? 0) > 0 ? "$" + selectedRequest.tip_amount : "No tip"}
                  </p>
                </div>
                <div className="bg-white/5 rounded-xl p-3">
                  <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Status</p>
                  <p className="text-sm font-black capitalize" style={{
                    color: selectedRequest.status === "played" ? "#00897B" : selectedRequest.status === "playing" ? "#FAC775" : selectedRequest.status === "declined" ? "#f87171" : "#6B7280"
                  }}>{selectedRequest.status}</p>
                </div>
              </div>

              <div className="bg-white/5 rounded-xl p-3">
                <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Received</p>
                <p className="text-sm text-white">{new Date(selectedRequest.created_at).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}</p>
              </div>

              <button
                onClick={() => setSelectedRequest(null)}
                className="w-full py-3 rounded-xl text-xs font-black tracking-wider text-white transition mt-2"
                style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.1)" }}
              >
                CLOSE
              </button>
            </div>
          </div>
        </div>
      )}

      {showQRFullscreen && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-zinc-950"
          onClick={() => setShowQRFullscreen(false)}
        >
          <p className="text-xs uppercase tracking-widest text-gray-500 mb-8">Scan to request a song or tip</p>
          <div className="bg-white p-6 rounded-2xl mb-8">
            <QRCodeSVG
              value={"https://thats-my-dj.vercel.app/dj/" + urlSlug}
              size={240}
              bgColor="#ffffff"
              fgColor="#000000"
              level="H"
            />
          </div>
          <p className="text-lg font-bold mb-2">{stageName}</p>
          <p className="text-sm text-gray-500 mb-12">godj.app/dj/{urlSlug}</p>
          <p className="text-xs text-gray-600">Tap anywhere to close</p>
        </div>
      )}

      <div className="fixed bottom-0 left-0 right-0 bg-zinc-950 py-4 px-6 border-t border-white/5 z-10">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-4">
          <p className={"text-xs flex-1 " + (saveMessage === "Saved!" || saveMessage.includes("complete") ? "" : saveMessage.startsWith("Error") ? "text-red-400" : "text-gray-500")} style={{ color: (saveMessage === "Saved!" || saveMessage.includes("complete")) ? BRAND : undefined }}>{saveMessage}</p>
          <div className="flex gap-3">
            <button
              onClick={() => setShowQRFullscreen(true)}
              className="px-6 py-4 rounded font-bold tracking-wider text-white text-sm transition"
              style={{ background: BRAND }}
            >
              SHOW QR
            </button>
            <button onClick={handleSave} disabled={saving} className="px-8 py-4 bg-white text-black font-bold tracking-wider text-sm rounded hover:bg-gray-200 transition disabled:opacity-50 disabled:cursor-not-allowed">
              {saving ? "SAVING..." : "SAVE CHANGES"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

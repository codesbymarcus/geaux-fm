"use client";
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';

import { useEffect, useState, useCallback } from "react";
import { QRCodeSVG } from "qrcode.react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";
import WaveformPlayer from "../components/WaveformPlayer";
import DJInbox from "../components/DJInbox";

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

type SongSubmission = {
  id: string;
  artist_name: string;
  artist_email: string | null;
  artist_phone: string | null;
  artist_instagram: string | null;
  artist_tiktok: string | null;
  artist_soundcloud: string | null;
  artist_spotify: string | null;
  song_title: string;
  genre: string | null;
  bpm: number | null;
  song_key: string | null;
  original_url: string;
  clean_url: string | null;
  dirty_url: string | null;
  intro_url: string | null;
  eight_bar_url: string | null;
  acapella_url: string | null;
  instrumental_url: string | null;
  artwork_url: string | null;
  message: string | null;
  dj_feedback: string | null;
  feedback_requested: boolean;
  feedback_fee_paid: number;
  status: string;
  created_at: string;
};

const BRAND = "#0097A7";
type Tab = "live" | "money" | "history" | "bookings" | "submissions" | "inbox" | "profile" | "settings";

export default function DashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [activeTab, setActiveTab] = useState<Tab>("live");
  const [submissions, setSubmissions] = useState<SongSubmission[]>([]);
  const [playingSubmission, setPlayingSubmission] = useState<string | null>(null);
  const [djId, setDjId] = useState<string | null>(null);
  const [djEmail, setDjEmail] = useState<string>("");

  const [stageName, setStageName] = useState("");
  const [urlSlug, setUrlSlug] = useState("");
  const [bio, setBio] = useState("");
  const [isLive, setIsLive] = useState(false);
  const [wentLiveAt, setWentLiveAt] = useState<string | null>(null);
  const [showMoneyRain, setShowMoneyRain] = useState(false);
  const [expandedBooking, setExpandedBooking] = useState<string | null>(null);
  const [expandedSubmission, setExpandedSubmission] = useState<string | null>(null);
  const [overallFeedback, setOverallFeedback] = useState<Record<string, string>>({});
  const [savingFeedback, setSavingFeedback] = useState<string | null>(null);
  const [playingVersion, setPlayingVersion] = useState<string | null>(null);
  const [pushDebug, setPushDebug] = useState("");
  const [hasNewTips, setHasNewTips] = useState(false);
  const [currentVenue, setCurrentVenue] = useState("");
  const [nowPlaying, setNowPlaying] = useState("");
  const [nowPlayingResults, setNowPlayingResults] = useState<any[]>([]);
  const [nowPlayingSearching, setNowPlayingSearching] = useState(false);
  const [nowPlayingFocused, setNowPlayingFocused] = useState(false);
  const [nowPlayingJustSelected, setNowPlayingJustSelected] = useState(false);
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
  const [venueGeoName, setVenueGeoName] = useState<string | null>(null);
  const [venueGeoLat, setVenueGeoLat] = useState<number | null>(null);
  const [venueGeoLng, setVenueGeoLng] = useState<number | null>(null);

  const [stripeStatus, setStripeStatus] = useState<StripeStatus | null>(null);
  const [stripeBusy, setStripeBusy] = useState(false);

  const [requests, setRequests] = useState<SongRequest[]>([]);
  const [tips, setTips] = useState<Tip[]>([]);
  const [pendingTransfers, setPendingTransfers] = useState<PendingTransfer[]>([]);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [submissionFee, setSubmissionFee] = useState<number>(0);
  const [feedbackFee, setFeedbackFee] = useState<number>(0);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [showQRFullscreen, setShowQRFullscreen] = useState(false);
  const [loyalPatrons, setLoyalPatrons] = useState<LoyalPatron[]>([]);
  const [allRequests, setAllRequests] = useState<SongRequest[]>([]);
  const [clearingHistory, setClearingHistory] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{ message: string; onConfirm: () => void } | null>(null);
  const [clearHistoryModal, setClearHistoryModal] = useState(false);
  const [clearStatuses, setClearStatuses] = useState<string[]>([]);
  const [requestSearch, setRequestSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [showFilters, setShowFilters] = useState(false);
  const [tipMin, setTipMin] = useState("");
  const [tipMax, setTipMax] = useState("");
  const [selectedRequest, setSelectedRequest] = useState<SongRequest | null>(null);
  const [bookings, setBookings] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editingEventVenue, setEditingEventVenue] = useState("");
  const [editingEventDate, setEditingEventDate] = useState("");
  const [editingEventTime, setEditingEventTime] = useState("");
  const [editingEventDesc, setEditingEventDesc] = useState("");
  const [newEventVenue, setNewEventVenue] = useState("");
  const [newEventDate, setNewEventDate] = useState("");
  const [newEventTime, setNewEventTime] = useState("");
  const [newEventDesc, setNewEventDesc] = useState("");
  const [newEventAddress, setNewEventAddress] = useState("");
  const [newEventFlyer, setNewEventFlyer] = useState("");
  const [newEventHighlight, setNewEventHighlight] = useState("");
  const [newEventHighlights, setNewEventHighlights] = useState<string[]>([]);
  const [uploadingFlyer, setUploadingFlyer] = useState(false);
  const [addingEvent, setAddingEvent] = useState(false);
  const [chartRange, setChartRange] = useState<"7d"|"30d"|"ytd"|"1y"|"5y">("7d");
  const [stripeBalance, setStripeBalance] = useState<{available:number; pending:number} | null>(null);
  const [showLiveDurationModal, setShowLiveDurationModal] = useState(false);
  const [customHours, setCustomHours] = useState("");

  const sanitizeSlug = (input: string) => input.toLowerCase().replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-");
  const autoGenerateSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

  useEffect(() => {
    async function loadProfile() {
const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) { window.location.href = "/signin"; return; }
      setDjEmail(user.email || "");
      const { data: dj } = await supabase.from("djs").select("*").eq("id", user.id).single();
      if (!dj) { window.location.href = "/patron-dashboard"; return; }
      {
        setDjId(dj.id);
        setStageName(dj.stage_name || "");
        setUrlSlug(dj.url_slug || autoGenerateSlug(dj.stage_name || ""));
        setBio(dj.bio || "");
        if (!dj.url_slug || dj.url_slug.trim() === "") {
          window.location.href = "/setup";
          return;
        }
        setIsLive(dj.is_live || false);
        setCurrentVenue(dj.current_venue || "");
        (async () => { try {
          const isCap = typeof window !== "undefined" && !!(window as any).Capacitor;
          setPushDebug("Cap: " + isCap);
          if (isCap) {
            const { PushNotifications } = await import("@capacitor/push-notifications");
            setPushDebug("Plugin loaded");
            const perm = await PushNotifications.requestPermissions();
            setPushDebug("Perm: " + perm.receive);
            if (perm.receive === "granted") {
              setPushDebug("Setting up listeners...");
              await PushNotifications.addListener("registration", async (token) => {
                setPushDebug("Token: " + token.value.substring(0, 8) + "...");
                await fetch("/api/push/register", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ userId: user.id, token: token.value, platform: "ios" }),
                });
                setPushDebug("Saved via listener");
              });
              await PushNotifications.addListener("registrationError", (err) => {
                setPushDebug("ERROR: " + JSON.stringify(err));
              });
              setPushDebug("Listeners ready, registering...");
              await PushNotifications.register();
              setPushDebug("Register called");
              // Claim any unclaimed device tokens for this user
              const claimToken = async () => {
                try {
                  const res = await fetch("/api/push/claim-token", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ userId: user.id }),
                  });
                  const data = await res.json();
                  if (data.claimed) {
                    setPushDebug("Token claimed!");
                  } else {
                    setPushDebug("No unclaimed token yet");
                  }
                } catch {}
              };
              setTimeout(claimToken, 5000);
              setTimeout(claimToken, 10000);
              setTimeout(claimToken, 20000);
            }
          }
        } catch (pushErr: any) {
          setPushDebug("Catch: " + (pushErr?.message || pushErr));
        } })();
        setNowPlaying(dj.now_playing || "");
        setGenres(dj.genres || []);
        setInstagram(dj.instagram || "");
        setTiktok(dj.tiktok || "");
        setSoundcloud(dj.soundcloud || "");
        setSpotify(dj.spotify || "");
        setFacebook(dj.facebook || "");
        setYoutube(dj.youtube || "");
        setAvatarUrl(dj.avatar_url || null);
        setSubmissionFee(dj.submission_fee || 0);
        setFeedbackFee(dj.feedback_fee || 0);
        if (dj.latitude && dj.longitude) { setLatitude(dj.latitude); setLongitude(dj.longitude); setGeoStatus("granted"); }

        setLoading(false);

        const [stripeRes, reqsRes, tipsRes, pendingRes, allReqRes, patronRes, bookingsRes, eventsRes, submissionsRes] = await Promise.allSettled([
          fetch("/api/stripe/account-status?djId=" + dj.id, { redirect: "follow" }).then(r => r.ok ? r.json() : null).catch(() => null),
          supabase.from("song_requests").select("*").eq("dj_id", dj.id).in("status", ["pending", "playing"]).order("created_at", { ascending: false }),
          supabase.from("tips").select("*").eq("dj_id", dj.id).order("created_at", { ascending: false }).limit(100),
          supabase.from("pending_transfers").select("*").eq("dj_id", dj.id).eq("status", "pending"),
          supabase.from("song_requests").select("*").eq("dj_id", dj.id).order("created_at", { ascending: false }).limit(200),
          supabase.from("song_requests").select("patron_id, tip_amount, patrons(display_name)").eq("dj_id", dj.id).not("patron_id", "is", null),
          supabase.from("booking_requests").select("*").eq("dj_id", dj.id).order("created_at", { ascending: false }),
          supabase.from("dj_events").select("*").eq("dj_id", dj.id).gte("event_date", new Date().toISOString().split("T")[0]).order("event_date", { ascending: true }),
          supabase.from("song_submissions").select("*").eq("dj_id", dj.id).order("created_at", { ascending: false }),
        ]);

        if (stripeRes.status === "fulfilled" && stripeRes.value) setStripeStatus(stripeRes.value);
        if (reqsRes.status === "fulfilled" && reqsRes.value.data) setRequests(reqsRes.value.data);
        if (tipsRes.status === "fulfilled" && tipsRes.value.data) setTips(tipsRes.value.data);
        if (pendingRes.status === "fulfilled" && pendingRes.value.data) setPendingTransfers(pendingRes.value.data);
        if (allReqRes.status === "fulfilled" && allReqRes.value.data) setAllRequests(allReqRes.value.data);
        if (patronRes.status === "fulfilled" && patronRes.value.data) {
          const reqData = patronRes.value.data;
          const patronMap: Record<string, LoyalPatron> = {};
          reqData.forEach((r: any) => {
            if (!r.patron_id) return;
            if (!patronMap[r.patron_id]) patronMap[r.patron_id] = { patron_id: r.patron_id, display_name: r.patrons?.display_name || null, request_count: 0, tip_count: 0 };
            patronMap[r.patron_id].request_count++;
            if (r.tip_amount && r.tip_amount > 0) patronMap[r.patron_id].tip_count += r.tip_amount;
          });
          setLoyalPatrons(Object.values(patronMap).sort((a, b) => b.request_count - a.request_count).slice(0, 5));
        }
        if (bookingsRes.status === "fulfilled" && bookingsRes.value.data) setBookings(bookingsRes.value.data);
        if (eventsRes.status === "fulfilled" && eventsRes.value.data) setEvents(eventsRes.value.data);
        if (submissionsRes.status === "fulfilled" && submissionsRes.value.data) setSubmissions(submissionsRes.value.data);
      }
      const params = new URLSearchParams(window.location.search);
      if (params.get("stripe") === "success") { setSaveMessage("Stripe onboarding complete!"); setTimeout(() => setSaveMessage(""), 5000); window.history.replaceState({}, "", "/dashboard"); }
    }
    loadProfile();
  }, []);

  useEffect(() => {
    if (nowPlayingJustSelected) { setNowPlayingJustSelected(false); return; }
    if (nowPlaying.trim().length < 2) { setNowPlayingResults([]); return; }
    const t = setTimeout(async () => {
      setNowPlayingSearching(true);
      try {
        const res = await fetch("/api/spotify/search?q=" + encodeURIComponent(nowPlaying.trim()) + "&type=track");
        const data = await res.json();
        const tracks = (data?.tracks?.items || []).sort((a: any, b: any) => b.popularity - a.popularity).slice(0, 8);
        setNowPlayingResults(tracks);
      } catch {}
      setNowPlayingSearching(false);
    }, 350);
    return () => clearTimeout(t);
  }, [nowPlaying]);

  useEffect(() => {
    if (!djId) return;
    async function loadBalance() {
      try {
        const res = await fetch("/api/stripe/balance", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ djId }),
        });
        if (res.ok) {
          const data = await res.json();
          setStripeBalance({ available: data.available, pending: data.pending });
        }
      } catch {}
    }
    loadBalance();
  }, [djId]);

  useEffect(() => {
    if (!djId) return;
    const channel = supabase.channel("song_requests_realtime")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "song_requests", filter: "dj_id=eq." + djId }, (payload) => setRequests((prev) => [payload.new as SongRequest, ...prev]))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "song_requests", filter: "dj_id=eq." + djId }, (payload) => {
        const updated = payload.new as SongRequest;
        setRequests((prev) => { if (updated.status === "played" || updated.status === "declined") return prev.filter((r) => r.id !== updated.id); return prev.map((r) => (r.id === updated.id ? updated : r)); });
      }).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [djId]);

  useEffect(() => {
    if (!djId) return;
    const tipsChannel = supabase.channel("tips_realtime")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "tips", filter: "dj_id=eq." + djId }, (payload) => {
        setTips((prev) => [payload.new as Tip, ...prev]);
        setHasNewTips(true);
        setShowMoneyRain(true);
        setTimeout(() => setShowMoneyRain(false), 3500);
      }).subscribe();

    const bookingsChannel = supabase.channel("booking_requests_realtime")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "booking_requests", filter: "dj_id=eq." + djId }, (payload) => {
        setBookings((prev) => [payload.new as any, ...prev]);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "booking_requests", filter: "dj_id=eq." + djId }, (payload) => {
        const updated = payload.new as any;
        setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      })
      .subscribe();
    const bookingsPoll = setInterval(async () => {
      const { data } = await supabase.from("booking_requests").select("*").eq("dj_id", djId).order("created_at", { ascending: false });
      if (data) setBookings(data);
    }, 5000);
    return () => { supabase.removeChannel(bookingsChannel); clearInterval(bookingsPoll); };
  }, [djId]);

  const handleToggleLive = async () => {
    if (!isLive) {
      setShowLiveDurationModal(true);
      return;
    }
    setIsLive(false);
    setWentLiveAt(null);
    const updatePayload: Record<string, unknown> = {
      is_live: false, now_playing: "", now_playing_art: null, went_live_at: null, live_until: null,
    };
    if (djId) await supabase.from("djs").update(updatePayload).eq("id", djId);
  };

  const confirmGoLive = async (hours: number) => {
    setShowLiveDurationModal(false);
    setIsLive(true);
    setWentLiveAt(new Date().toISOString());
    try {
      const geoRes = await fetch("https://ipwho.is/");
      const geoData = await geoRes.json();
      if (geoData.success && geoData.latitude && geoData.longitude) {
        setLatitude(geoData.latitude);
        setLongitude(geoData.longitude);
      }
    } catch {}
    const now = new Date();
    const liveUntil = new Date(now.getTime() + hours * 60 * 60 * 1000);
    const updatePayload: Record<string, unknown> = {
      is_live: true,
      went_live_at: now.toISOString(),
      live_until: liveUntil.toISOString(),
    };
    if (djId) await supabase.from("djs").update(updatePayload).eq("id", djId);
  };

  const handleStripeConnect = async () => {
    if (!djId || !djEmail) return;
    setStripeBusy(true);
    try {
      const res = await fetch("/api/stripe/onboard", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ djId, email: djEmail, returnUrl: window.location.origin }) });
      const data = await res.json();
      if (data.success && data.onboardUrl) { window.location.href = data.onboardUrl; }
      else { setSaveMessage("Error: " + (data.error || "Could not start Stripe onboarding")); setStripeBusy(false); }
    } catch { setSaveMessage("Error: Could not connect to Stripe"); setStripeBusy(false); }
  };

  const updateRequestStatus = async (id: string, status: string, req?: any) => {
    if (status === "declined" && req && req.tip_amount > 0) {
      if (!window.confirm("This request came with a $" + Number(req.tip_amount).toFixed(2) + " tip. The hold will be released and the patron won\'t be charged. Decline anyway?")) return;
    }
    if (req?.stripe_payment_intent_id) {
      try {
        if (status === "playing") {
          await fetch("/api/stripe/capture-payment", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paymentIntentId: req.stripe_payment_intent_id, action: "capture" }) });
        } else if (status === "declined") {
          await fetch("/api/stripe/capture-payment", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paymentIntentId: req.stripe_payment_intent_id, action: "cancel" }) });
        }
      } catch (err) { console.error("Stripe capture/cancel error:", err); }
    }
    await supabase.from("song_requests").update({ status }).eq("id", id);
    if (status === "playing" && req && djId) {
      // Auto-mark any currently playing song as played first
      const currentlyPlaying = requests.filter(r => r.status === "playing" && r.id !== id);
      for (const r of currentlyPlaying) {
        await supabase.from("song_requests").update({ status: "played" }).eq("id", r.id);
      }
      setRequests(prev => prev.map(r =>
        r.status === "playing" && r.id !== id ? { ...r, status: "played" } : r
      ));
      const nowPlayingText = req.artist ? req.song_title + " — " + req.artist : req.song_title;
      setNowPlaying(nowPlayingText);
      // Fetch album art from Spotify
      let artUrl = "";
      try {
        const searchTerm = req.artist ? req.song_title + " artist:" + req.artist : req.song_title;
        const res = await fetch("/api/spotify/search?q=" + encodeURIComponent(searchTerm) + "&type=track");
        const data = await res.json();
        const track = data?.tracks?.items?.[0];
        if (track?.album?.images?.[0]?.url) artUrl = track.album.images[0].url;
      } catch {}
      await supabase.from("djs").update({ now_playing: nowPlayingText, now_playing_art: artUrl || null }).eq("id", djId);
    }
    if (status === "played" && djId) {
      setNowPlaying("");
      await supabase.from("djs").update({ now_playing: "", now_playing_art: null }).eq("id", djId);
    }
  };
  const handleAddGenre = () => { const t = newGenre.trim(); if (t && !genres.includes(t)) { setGenres([...genres, t]); setNewGenre(""); } };
  const handleRemoveGenre = (genre: string) => { setGenres(genres.filter((g) => g !== genre)); };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !djId) return;
    setUploadingAvatar(true);
    const ext = file.name.split(".").pop();
    const path = djId + "/avatar." + ext;
    const { error: uploadError } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
    if (uploadError) { setSaveMessage("Error uploading photo: " + uploadError.message); setUploadingAvatar(false); return; }
    const { data } = supabase.storage.from("avatars").getPublicUrl(path);
    const url = data.publicUrl + "?t=" + Date.now();
    await supabase.from("djs").update({ avatar_url: url }).eq("id", djId);
    setAvatarUrl(url);
    setUploadingAvatar(false);
    setSaveMessage("Photo updated!");
    setTimeout(() => setSaveMessage(""), 3000);
  };

  const handleClearByStatus = async (status: string) => {
    if (!djId) return;
    setClearingHistory(true);
    await supabase.from("song_requests").delete().eq("dj_id", djId).eq("status", status);
    setAllRequests((prev) => prev.filter((r) => r.status !== status));
    setRequests((prev) => prev.filter((r) => r.status !== status));
    setClearingHistory(false);
    setSaveMessage("Cleared " + status + " requests.");
    setTimeout(() => setSaveMessage(""), 3000);
  };

  const handleSave = async () => {
    if (!djId) { setSaveMessage("Error: No DJ ID loaded"); return; }
    if (!urlSlug.trim()) { setSaveMessage("Error: URL handle is required"); return; }
    setSaving(true);
    setSaveMessage("Saving...");
    const updatePayload: Record<string, unknown> = { stage_name: stageName, url_slug: urlSlug.toLowerCase(), bio, is_live: isLive, now_playing: isLive ? nowPlaying : "", current_venue: currentVenue, genres, instagram, tiktok, soundcloud, spotify, facebook, youtube, submission_fee: submissionFee };
    if (isLive && latitude !== null && longitude !== null) { updatePayload.latitude = latitude; updatePayload.longitude = longitude; updatePayload.location_updated_at = new Date().toISOString(); }
    const { data, error } = await supabase.from("djs").update(updatePayload).eq("id", djId).select();
    setSaving(false);
    if (error) { setSaveMessage(error.message.includes("duplicate") ? "Error: That URL is already taken" : "Error: " + error.message); }
    else if (!data || data.length === 0) { setSaveMessage("Error: No rows updated (RLS may be blocking)"); }
    else { setSaveMessage("Saved!"); setTimeout(() => setSaveMessage(""), 3000); }
  };

  const handleSignOut = async () => { await supabase.auth.signOut(); window.location.href = "/"; };

  const formatTimeAgo = (dateStr: string) => {
    const now = new Date(); const then = new Date(dateStr);
    const seconds = Math.floor((now.getTime() - then.getTime()) / 1000);
    if (seconds < 60) return seconds + "s ago";
    const minutes = Math.floor(seconds / 60); if (minutes < 60) return minutes + "m ago";
    const hours = Math.floor(minutes / 60); if (hours < 24) return hours + "h ago";
    return Math.floor(hours / 24) + "d ago";
  };

  const handleShareFile = async (url: string, filename: string) => {
    try {
      setSaveMessage("Preparing file...");
      const res = await fetch(url, { mode: "cors" }).catch(() => fetch(url, { mode: "no-cors" }));
      const blob = await res.blob();
      const ext = url.split(".").pop()?.split("?")[0] || "mp3";
      const file = new File([blob], filename + "." + ext, { type: blob.type });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: filename });
        setSaveMessage("");
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = filename + "." + ext;
        a.click();
        URL.revokeObjectURL(a.href);
        setSaveMessage("Downloaded!");
        setTimeout(() => setSaveMessage(""), 3000);
      }
    } catch (err: any) {
      if (err.name !== "AbortError") { setSaveMessage("Error: " + (err.message || "Share failed")); setTimeout(() => setSaveMessage(""), 3000); }
      else { setSaveMessage(""); }
    }
  };

  const handleShareAll = async (versions: {label: string; url: string}[], songTitle: string, artistName: string) => {
    try {
      setSaveMessage("Preparing files...");
      const files = await Promise.all(versions.map(async (v) => {
        const res = await fetch(v.url);
        const blob = await res.blob();
        const ext = v.url.split(".").pop()?.split("?")[0] || "mp3";
        return new File([blob], artistName + " - " + songTitle + " (" + v.label + ")." + ext, { type: blob.type });
      }));
      if (navigator.share && navigator.canShare && navigator.canShare({ files })) {
        await navigator.share({ files, title: songTitle + " by " + artistName });
        setSaveMessage("");
      } else {
        files.forEach((file, i) => {
          setTimeout(() => { const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); URL.revokeObjectURL(a.href); }, i * 500);
        });
        setSaveMessage("Downloading " + files.length + " files...");
        setTimeout(() => setSaveMessage(""), 3000);
      }
    } catch (err: any) {
      if (err.name !== "AbortError") { setSaveMessage("Error: " + (err.message || "Share failed")); setTimeout(() => setSaveMessage(""), 3000); }
      else { setSaveMessage(""); }
    }
  };

  if (loading) return <div className="min-h-screen bg-black text-white flex items-center justify-center">
    <p className="text-sm text-gray-500 uppercase tracking-widest">Loading...</p>
  </div>;

  const pendingCount = requests.filter((r) => r.status === "pending").length;
  const totalEarned = tips.reduce((sum, t) => sum + t.amount, 0);
  const pendingAmount = pendingTransfers.reduce((sum, t) => sum + t.dj_amount, 0);

  const handleAddEvent = async () => {
    if (!newEventVenue.trim() || !newEventDate || !djId) return;
    setAddingEvent(true);
    const { data, error } = await supabase.from("dj_events").insert({
      dj_id: djId, venue_name: newEventVenue.trim(), event_date: newEventDate,
      start_time: newEventTime || null, description: newEventDesc.trim() || null,
      address: newEventAddress.trim() || null,
      flyer_url: newEventFlyer || null,
      highlight_urls: newEventHighlights.length > 0 ? newEventHighlights : null,
    }).select().single();
    if (!error && data) {
      setEvents(prev => [...prev, data].sort((a, b) => a.event_date.localeCompare(b.event_date)));
      setNewEventVenue(""); setNewEventDate(""); setNewEventTime(""); setNewEventDesc("");
      setNewEventAddress(""); setNewEventFlyer(""); setNewEventHighlight(""); setNewEventHighlights([]);
    }
    setAddingEvent(false);
  };

  const handleDeleteEvent = async (id: string) => {
    await supabase.from("dj_events").delete().eq("id", id);
    setEvents(prev => prev.filter(e => e.id !== id));
  };

  const handleSaveEvent = async (id: string) => {
    const updates: any = {};
    if (editingEventVenue.trim()) updates.venue_name = editingEventVenue.trim();
    if (editingEventDate) updates.event_date = editingEventDate;
    if (editingEventTime) updates.start_time = editingEventTime;
    updates.description = editingEventDesc;
    await supabase.from("dj_events").update(updates).eq("id", id);
    setEvents(prev => prev.map(e => e.id === id ? { ...e, ...updates } : e));
    setEditingEventId(null);
  };

  const tabs: { id: Tab; label: string; dot?: boolean }[] = [
    { id: "live", label: "Live", dot: isLive },
    { id: "money", label: "Money" },
    { id: "history", label: "History" },
    { id: "bookings", label: "Bookings", dot: bookings.some(b => b.status === "pending") },
    { id: "submissions", label: "Submissions", dot: submissions.some(s => s.status === "pending") },
    { id: "inbox", label: "Inbox" },
    { id: "profile", label: "Profile" },
    { id: "settings", label: "Settings" },
  ];

  const filteredRequests = allRequests.filter((req) => {
    const matchSearch = requestSearch.trim() === "" || req.song_title.toLowerCase().includes(requestSearch.toLowerCase()) || (req.artist && req.artist.toLowerCase().includes(requestSearch.toLowerCase()));
    const matchStatus = filterStatus === "all" || req.status === filterStatus;
    const tip = req.tip_amount ?? 0;
    const min = tipMin !== "" ? parseFloat(tipMin) : null;
    const max = tipMax !== "" ? parseFloat(tipMax) : null;
    const matchTip = (min === null || tip >= min) && (max === null || tip <= max);
    return matchSearch && matchStatus && matchTip;
  });

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <div className="fixed top-0 left-0 right-0 bg-black z-30">
      <header className="border-b border-white/5 px-6 py-4" style={{ paddingTop: "max(16px, env(safe-area-inset-top, 16px))" }}>
        <div className="flex justify-between items-center max-w-3xl mx-auto">
          <div className="flex items-center gap-3">
            {avatarUrl ? (
              <img src={avatarUrl} alt={stageName} className="w-8 h-8 rounded-full object-cover" />
            ) : (
              <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-black" style={{ background: "rgba(0,151,167,0.3)", color: BRAND }}>
                {stageName ? stageName.charAt(0).toUpperCase() : "?"}
              </div>
            )}
            <div>
              <p className="text-sm font-black">{stageName || "Dashboard"}</p>
              {isLive && <p className="text-xs font-bold flex items-center gap-1" style={{ color: "#0097A7" }}><span className="inline-block w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />LIVE</p>}
            </div>
          </div>
          <div className="flex gap-4 items-center">
            {urlSlug && <a href={"/dj/" + urlSlug} className="text-xs text-gray-500 hover:text-white transition">View Profile</a>}
            <button onClick={() => setActiveTab("settings")} className="text-xs text-gray-500 hover:text-white transition">Settings</button>
            <button onClick={handleSignOut} className="text-xs text-gray-500 hover:text-white transition">Sign out</button>
          </div>
        </div>
      </header>

      <style>{`
        @keyframes pulse-glow-gold {
          0%, 100% { box-shadow: 0 0 0 0 rgba(250,199,117,0); }
          50% { box-shadow: 0 0 12px 2px rgba(250,199,117,0.2); }
        }
        @keyframes pulse-glow-purple {
          0%, 100% { box-shadow: 0 0 0 0 rgba(192,132,252,0); }
          50% { box-shadow: 0 0 12px 2px rgba(192,132,252,0.2); }
        }
      `}</style>

      {/* Tab Navigation */}
      <div className="border-b border-white/5 overflow-hidden">
        <div className="max-w-3xl mx-auto px-4 overflow-x-auto" style={{ scrollbarWidth: "none", WebkitOverflowScrolling: "touch" }}>
          <div className="flex gap-0" style={{ minWidth: "max-content" }}>
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => { if (tab.id === "money" && hasNewTips) { setShowMoneyRain(true); setHasNewTips(false); setTimeout(() => setShowMoneyRain(false), 3500); } setActiveTab(tab.id); }}
                className="relative px-4 py-4 text-xs font-black uppercase tracking-widest transition flex-shrink-0 whitespace-nowrap"
                style={{ color: activeTab === tab.id ? "white" : "#4B5563", borderBottom: activeTab === tab.id ? "2px solid #0097A7" : "2px solid transparent" }}
              >
                {tab.label}
                {tab.dot && <span className="absolute top-3 right-2 w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />}
              </button>
            ))}
          </div>
        </div>
      </div>
      </div>

      <div className="max-w-3xl mx-auto px-6 py-8 pb-32" style={{ paddingTop: "calc(100px + env(safe-area-inset-top, 0px))" }}>

        {activeTab === "live" && (
          <div className="space-y-6">
            {/* Live Toggle - TOP */}
            <div className="rounded-2xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="font-black text-white mb-0.5 flex items-center gap-2">{isLive ? <><span className="inline-block w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />You are Live</> : "Geaux Live"}</p>
                  <p className="text-xs text-gray-500">{isLive ? "Patrons can request songs and tip you" : "Toggle on to start your set"}</p>
                </div>
                <button onClick={handleToggleLive} className="relative w-14 h-7 rounded-full transition flex-shrink-0" style={{ background: isLive ? BRAND : "#27272a" }}>
                  <span className={"absolute top-1 w-5 h-5 rounded-full bg-white transition-all " + (isLive ? "left-8" : "left-1")} />
                </button>
              </div>

              {showLiveDurationModal && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" style={{ background: "rgba(0,0,0,0.7)" }} onClick={() => setShowLiveDurationModal(false)}>
                  <div className="w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-5" style={{ background: "#111", border: "1px solid rgba(255,255,255,0.1)" }} onClick={(e) => e.stopPropagation()}>
                    <p className="text-sm font-black text-white mb-1">DJ Set Time</p>
                    <p className="text-xs text-gray-500 mb-4">We will automatically take you offline after this so patrons never see a stale session.</p>
                    <div className="grid grid-cols-3 gap-2 mb-3">
                      {[2,4,6,8,10].map((h) => (
                        <button key={h} onClick={() => { setCustomHours(String(h)); }}
                          className="py-3 rounded-xl font-black text-sm transition"
                          style={{ background: Number(customHours) === h ? BRAND : "rgba(255,255,255,0.06)", border: "1px solid " + (Number(customHours) === h ? BRAND : "rgba(255,255,255,0.12)"), color: "white", transform: Number(customHours) === h ? "scale(1.05)" : "scale(1)" }}>
                          {h}h
                        </button>
                      ))}
                      <div className="flex items-center gap-1">
                        <input type="number" min={1} max={24} value={![2,4,6,8,10].includes(Number(customHours)) ? customHours : ""} onChange={(e) => setCustomHours(e.target.value)} placeholder="Custom" onFocus={() => setCustomHours("")}
                          className="w-full bg-black border border-white/10 rounded-xl px-2 py-3 text-sm text-center focus:outline-none focus:border-white/25 transition" />
                      </div>
                    </div>
                    <button onClick={() => { if (customHours && Number(customHours) > 0) confirmGoLive(Number(customHours)); }}
                      disabled={!customHours || Number(customHours) <= 0}
                      className="w-full py-3 rounded-xl font-black text-xs tracking-widest uppercase text-white transition mb-2 disabled:opacity-30"
                      style={{ background: BRAND }}>
                      Geaux Live {customHours && Number(customHours) > 0 ? "for " + customHours + "h" : ""}
                    </button>
                    <button onClick={() => setShowLiveDurationModal(false)} className="w-full py-2 text-center text-xs text-gray-500 hover:text-gray-300 transition">
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <p className="text-xs uppercase tracking-widest text-gray-600 mb-1.5">Current Venue</p>
                  <input type="text" value={currentVenue} onChange={(e) => { setCurrentVenue(e.target.value); setVenueGeoName(null); }}
                    onBlur={async () => {
                      if (!currentVenue.trim() || currentVenue.trim().length < 3) return;
                      try {
                        const res = await fetch("https://nominatim.openstreetmap.org/search?q=" + encodeURIComponent(currentVenue.trim()) + "&format=json&limit=1");
                        const data = await res.json();
                        if (data && data.length > 0) {
                          const loc = data[0];
                          setVenueGeoName(loc.display_name.split(",").slice(0,2).join(",").trim());
                          setVenueGeoLat(parseFloat(loc.lat));
                          setVenueGeoLng(parseFloat(loc.lon));
                        }
                      } catch {}
                      await supabase.from("djs").update({ current_venue: currentVenue.trim() }).eq("id", djId);
                      setSaveMessage("Venue updated");
                      setTimeout(() => setSaveMessage(""), 2000);
                    }}
                    placeholder="e.g. Dahlia Lounge" className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-white/25 transition" />
                  {venueGeoName && (
                    <div className="mt-2 rounded-lg p-3" style={{ background: "rgba(0,151,167,0.05)", border: "1px solid rgba(0,151,167,0.15)" }}>
                      <p className="text-xs text-gray-400 mb-2">Share venue location so patrons can find you?</p>
                      <p className="text-xs font-bold mb-3" style={{ color: "#0097A7" }}>{venueGeoName}</p>
                      <div className="flex gap-2">
                        <button onClick={async () => {
                          if (venueGeoLat !== null && venueGeoLng !== null) {
                            setLatitude(venueGeoLat);
                            setLongitude(venueGeoLng);
                            await supabase.from("djs").update({ latitude: venueGeoLat, longitude: venueGeoLng, location_updated_at: new Date().toISOString() }).eq("id", djId);
                            setSaveMessage("Location shared");
                            setTimeout(() => setSaveMessage(""), 2000);
                          }
                          setVenueGeoName(null);
                        }} className="flex-1 py-2 rounded-lg text-xs font-black tracking-wider uppercase text-white transition" style={{ background: "#0097A7" }}>
                          Yes
                        </button>
                        <button onClick={() => setVenueGeoName(null)} className="flex-1 py-2 rounded-lg text-xs font-black tracking-wider uppercase transition" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "#6B7280" }}>
                          No
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                {isLive && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <p className="text-xs uppercase tracking-widest text-gray-600">Now Playing</p>
                      {nowPlaying && (
                        <button
                          onClick={async () => {
                            setNowPlaying("");
                            if (djId) await supabase.from("djs").update({ now_playing: "" }).eq("id", djId);
                          }}
                          className="text-xs text-gray-600 hover:text-red-400 transition"
                        >
                          CLEAR ×
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <div className="flex gap-2">
                        <input type="text" value={nowPlaying}
                          onChange={(e) => setNowPlaying(e.target.value)}
                          onFocus={() => setNowPlayingFocused(true)}
                          onBlur={() => setTimeout(() => setNowPlayingFocused(false), 150)}
                          placeholder="Search a song — e.g. Levels"
                          className="flex-1 bg-black border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-white/25 transition" />
                        <button type="button"
                          onClick={async () => {
                            if (!nowPlaying.trim() || !djId) return;
                            setNowPlayingFocused(false);
                            setNowPlayingResults([]);
                            const text = nowPlaying.trim();
                            let art: string | null = null;
                            try {
                              const res = await fetch("/api/spotify/search?q=" + encodeURIComponent(text) + "&type=track");
                              const data = await res.json();
                              const top = (data?.tracks?.items || [])[0];
                              art = top?.album?.images?.[0]?.url || null;
                            } catch {}
                            await supabase.from("djs").update({ now_playing: text, now_playing_art: art }).eq("id", djId);
                          }}
                          disabled={!nowPlaying.trim()}
                          className="px-4 rounded-xl font-black text-xs tracking-widest uppercase text-white transition disabled:opacity-30 flex-shrink-0"
                          style={{ background: BRAND }}>
                          ▶ PLAY
                        </button>
                      </div>
                      {nowPlayingFocused && nowPlaying.trim().length >= 2 && (nowPlayingSearching || nowPlayingResults.length > 0) && (
                        <div className="absolute left-0 right-0 mt-1 rounded-xl overflow-hidden z-20 max-h-64 overflow-y-auto" style={{ background: "#111", border: "1px solid rgba(255,255,255,0.1)" }}>
                          {nowPlayingSearching ? (
                            <p className="text-xs text-gray-600 px-4 py-3">Searching...</p>
                          ) : (
                            nowPlayingResults.map((track: any) => (
                              <button key={track.id} type="button"
                                onClick={async () => {
                                  const artistNames = (track.artists || []).map((a: any) => a.name).join(", ");
                                  const text = track.name + " — " + artistNames;
                                  const art = track.album?.images?.[0]?.url || null;
                                  setNowPlayingJustSelected(true);
                                  setNowPlaying(text);
                                  setNowPlayingResults([]);
                                  setNowPlayingFocused(false);
                                  if (djId) await supabase.from("djs").update({ now_playing: text, now_playing_art: art }).eq("id", djId);
                                }}
                                className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-white/5 transition border-t border-white/5 first:border-t-0">
                                {track.album?.images?.[2]?.url ? <img src={track.album.images[2].url} alt="" className="w-9 h-9 rounded-lg flex-shrink-0" /> : <div className="w-9 h-9 rounded-lg bg-zinc-800 flex-shrink-0" />}
                                <div className="min-w-0">
                                  <p className="text-sm font-black text-white truncate">{track.name}</p>
                                  <p className="text-xs text-gray-500 truncate">{(track.artists || []).map((a: any) => a.name).join(", ")}</p>
                                </div>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-gray-700 mt-1">Search and select a song · saves instantly with album art</p>
                  </div>
                )}
              </div>
            </div>

            {/* Incoming Requests - PROMINENT */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs uppercase tracking-widest text-gray-500">Incoming Requests</p>
                <div className="flex items-center gap-3">
                  {pendingCount > 0 && (
                    <div className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: BRAND }} />
                      <span className="text-xs font-black uppercase tracking-widest" style={{ color: BRAND }}>{pendingCount} new</span>
                    </div>
                  )}
                  {requests.some(r => r.status === "pending") && (
                    <button onClick={() => setConfirmModal({
                      message: "Clear all pending requests?",
                      onConfirm: () => handleClearByStatus("pending")
                    })} className="text-xs font-black tracking-widest uppercase transition" style={{ color: "#4B5563" }}>
                      Clear Pending
                    </button>
                  )}
                </div>
              </div>
              <div className="rounded-2xl overflow-hidden" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
                {requests.length === 0 ? (
                  <div className="text-center py-10">
                    <p className="text-sm text-gray-600 mb-1">{isLive ? "No requests yet" : "Geaux Live to receive requests"}</p>
                    <p className="text-xs text-gray-700">{isLive ? "Share geaux.fm/dj/" + urlSlug : "Hit Geaux Live above to start"}</p>
                  </div>
                ) : (
                  <div className="divide-y divide-white/5">
                    {requests.map((req) => (
                      <div key={req.id} className="p-4" style={{ background: req.status === "playing" ? "rgba(0,151,167,0.05)" : "transparent" }}>
                        <div className="flex justify-between items-start mb-3">
                          <div className="flex-1">
                            <p className="font-black text-white">{req.song_title}</p>
                            {req.artist && <p className="text-sm text-gray-500">{req.artist}</p>}
                            {req.comment && <p className="text-xs text-gray-600 italic mt-1">"{req.comment}"</p>}
                            {(req.tip_amount ?? 0) > 0 && <p className="text-xs font-black mt-1" style={{ color: BRAND }}>${req.tip_amount} tip</p>}
                          </div>
                          <div className="text-right ml-3 flex-shrink-0">
                            <p className="text-xs text-gray-600">{formatTimeAgo(req.created_at)}</p>
                            {req.status === "playing" && <p className="text-xs font-black mt-1" style={{ color: BRAND }}>● PLAYING</p>}
                          </div>
                        </div>
                          <div className="flex gap-2">
                            {req.status === "pending" && (
                              <>
                                <button onClick={() => updateRequestStatus(req.id, "playing", req)} className="flex-1 py-2 rounded-lg text-xs font-black tracking-wider uppercase transition" style={{ background: "rgba(0,151,167,0.2)", border: "1px solid rgba(0,151,167,0.4)", color: BRAND }}>
                                  ▶ Playing Now
                                </button>
                                <button onClick={() => updateRequestStatus(req.id, "declined", req)} className="flex-1 py-2 rounded-lg text-xs font-black tracking-wider uppercase transition" style={{ background: "rgba(248,113,113,0.06)", border: "1px solid rgba(248,113,113,0.15)", color: "#f87171" }}>
                                  Decline
                                </button>
                              </>
                            )}
                            {req.status === "playing" && (
                              <button onClick={() => updateRequestStatus(req.id, "played", req)} className="flex-1 py-2.5 rounded-lg text-xs font-black tracking-wider uppercase transition" style={{ background: BRAND, color: "white" }}>
                                ✓ Done Playing
                              </button>
                            )}
                          </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Pending Transfer Warning */}
            {pendingTransfers.length > 0 && (
              <div className="rounded-2xl p-5" style={{ background: "rgba(250,199,117,0.08)", border: "1px solid rgba(250,199,117,0.3)" }}>
                <p className="font-black text-white mb-1">💸 Money waiting for you</p>
                <p className="text-sm text-gray-400 mb-3">Don&apos;t leave your bread on the table — connect your bank now.</p>
                <p className="text-sm font-black text-yellow-300 mb-4">${(pendingAmount / 100).toFixed(2)} waiting</p>
                <button onClick={handleStripeConnect} disabled={stripeBusy} className="px-5 py-2.5 rounded-xl font-black text-black text-xs tracking-widest uppercase transition disabled:opacity-50" style={{ background: "#FAC775" }}>
                  {stripeBusy ? "OPENING..." : "CONNECT BANK NOW"}
                </button>
              </div>
            )}

            {/* Loyal Patrons */}
            {/* Loyal Patrons */}
            {loyalPatrons.length > 0 && (
              <div>
                <p className="text-xs uppercase tracking-widest text-gray-500 mb-3">Your Loyal Patrons</p>
                <div className="rounded-2xl overflow-hidden" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
                  <p className="text-xs text-gray-600 px-5 pt-4 pb-2">Your regulars — show them some love tonight 🎵</p>
                  <div className="divide-y divide-white/5">
                    {loyalPatrons.map((p, i) => (
                      <div key={p.patron_id} className="flex items-center justify-between px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-black flex-shrink-0" style={{ background: "rgba(0,151,167,0.2)", color: BRAND }}>
                            {p.display_name ? p.display_name.charAt(0).toUpperCase() : "?"}
                          </div>
                          <div>
                            <p className="text-sm font-black text-white">{p.display_name || "Anonymous"}</p>
                            <p className="text-xs text-gray-600">
                              {p.request_count} request{p.request_count !== 1 ? "s" : ""}
                              {p.tip_count > 0 && <span style={{ color: BRAND }}> · ${p.tip_count.toFixed(2)} tipped</span>}
                            </p>
                          </div>
                        </div>
                        {i === 0 && <span className="text-xs font-black px-2.5 py-1 rounded-full" style={{ background: "rgba(250,199,117,0.15)", color: "#FAC775" }}>TOP FAN</span>}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* MONEY TAB */}
        {activeTab === "money" && showMoneyRain && (
          <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 50, overflow: "hidden" }}>
            <style>{"@keyframes dj-money-fall { 0% { transform: translateY(-30px) rotate(0deg); opacity: 1; } 100% { transform: translateY(100vh) rotate(720deg); opacity: 0; } }"}</style>
            {Array.from({ length: 25 }, (_, i) => (
              <span key={"mr"+i} style={{ position: "absolute", top: "-30px", left: Math.random() * 100 + "%", fontSize: "22px", color: "#0097A7", fontWeight: 900, animation: "dj-money-fall " + (1.5 + Math.random() * 2) + "s linear " + (Math.random() * 0.6) + "s forwards" }}>
                {["$", "$$", "$$$"][Math.floor(Math.random() * 3)]}
              </span>
            ))}
          </div>
        )}
        {activeTab === "money" && (() => {
          const MILESTONES = [100,500,1000,2500,5000,7500,10000,15000,20000,25000,30000,40000,50000,75000,100000];
          const totalDollars = totalEarned / 100;
          const now = new Date();
          // Build cumulative points
          const sorted = [...tips].sort((a,b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
          let running = 0;
          const cumPoints = sorted.map(t => ({ date: new Date(t.created_at), total: running += (t.amount/100) }));
          // Filter by range
          let cutoff = new Date(0);
          if (chartRange === "7d") { cutoff = new Date(now); cutoff.setDate(cutoff.getDate()-7); }
          else if (chartRange === "30d") { cutoff = new Date(now); cutoff.setDate(cutoff.getDate()-30); }
          else if (chartRange === "ytd") { cutoff = new Date(now.getFullYear(),0,1); }
          else if (chartRange === "1y") { cutoff = new Date(now); cutoff.setFullYear(cutoff.getFullYear()-1); }
          const pts = cumPoints.filter(p => p.date >= cutoff);
          const displayPts = pts.length > 0 ? pts : cumPoints.slice(-5);
          const firstVal = displayPts.length > 0 ? displayPts[0].total : 0;
          const lastVal = totalDollars;
          const change = lastVal - firstVal;
          const changePct = firstVal > 0 ? ((change/firstVal)*100).toFixed(1) : "0.0";
          const isUp = change >= 0;
          const lineColor = isUp ? BRAND : "#f87171";
          const maxVal = Math.max(...displayPts.map(p=>p.total), 100);
          const visibleMilestones = MILESTONES.filter(m => m <= maxVal * 1.2).slice(-6);
          const avgTip = tips.length > 0 ? (totalEarned / tips.length / 100).toFixed(2) : "0.00";
          const bestTip = tips.length > 0 ? (Math.max(...tips.map(t=>t.amount))/100).toFixed(2) : "0.00";
          const thisMonthTips = tips.filter(t => { const d = new Date(t.created_at); return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear(); });
          const thisMonth = (thisMonthTips.reduce((s,t)=>s+t.amount,0)/100).toFixed(2);
          // SVG chart path
          const svgW = 300; const svgH = 120;
          const vals = displayPts.map(p=>p.total);
          const minV = Math.min(...vals)*0.95; const maxV = Math.max(...vals)*1.05||100;
          const toX = (i:number) => (i/(vals.length-1||1))*svgW;
          const toY = (v:number) => svgH - ((v-minV)/(maxV-minV||1))*svgH;
          const pathD = vals.map((v,i)=>(i===0?"M":"L")+toX(i).toFixed(1)+","+toY(v).toFixed(1)).join(" ");
          const areaD = pathD + " L"+svgW+","+svgH+" L0,"+svgH+" Z";
          return (
          <div className="space-y-5">
            {/* Hero */}
            <div>
              {(() => {
                const now2 = new Date();
                const mondayStart = new Date(now2);
                mondayStart.setDate(mondayStart.getDate() - ((mondayStart.getDay() + 6) % 7));
                mondayStart.setHours(0,0,0,0);
                const weekTips = tips.filter(t => new Date(t.created_at) >= mondayStart);
                const weekTotal = weekTips.reduce((s, t) => s + (t.amount / 100), 0);
                const todayStart = new Date(now2); todayStart.setHours(0,0,0,0);
                const setTips2 = tips.filter(t => new Date(t.created_at) >= todayStart);
                const setTotal = setTips2.reduce((s, t) => s + (t.amount / 100), 0);
                const heroLabel = isLive ? "Today" : "This Week";
                const heroAmount = isLive ? setTotal : weekTotal;
                return (
                  <>
                    <p className="text-xs uppercase tracking-widest text-gray-600 mb-1">{heroLabel}</p>
                    <p className="text-5xl font-black text-white mb-1">${heroAmount.toFixed(2)}</p>
                    {isLive && <p className="text-xs text-gray-600 mb-1">This Week: ${weekTotal.toFixed(2)}</p>}
                    <p className="text-xs text-gray-700">All Time: ${totalDollars.toFixed(2)}</p>
                  </>
                );
              })()}
              <p className="text-sm font-black" style={{ color: isUp ? BRAND : "#f87171" }}>
                {isUp ? "+" : ""}{change.toFixed(2)} ({changePct}%) · {chartRange.toUpperCase()}
              </p>
            </div>
            {/* Range Buttons */}
            <div className="flex gap-2">
              {(["7d","30d","ytd","1y","5y"] as const).map(r => (
                <button key={r} onClick={() => setChartRange(r)}
                  className="text-xs font-black px-3 py-1.5 rounded-full transition"
                  style={{ background: chartRange===r ? "rgba(0,151,167,0.2)" : "rgba(255,255,255,0.05)", border: chartRange===r ? "1px solid rgba(0,151,167,0.4)" : "1px solid rgba(255,255,255,0.06)", color: chartRange===r ? BRAND : "#6B7280" }}>
                  {r==="7d"?"1W":r==="30d"?"1M":r.toUpperCase()}
                </button>
              ))}
            </div>
            {/* Chart */}
            <div className="rounded-2xl overflow-hidden relative" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div className="flex">
                <div className="flex-1 p-4 pb-2">
                  {displayPts.length < 2 ? (
                    <div className="flex items-center justify-center h-32">
                      <p className="text-xs text-gray-600">Not enough data for this range</p>
                    </div>
                  ) : (
                    <svg viewBox={"0 0 "+svgW+" "+svgH} className="w-full" style={{ height: "130px" }} preserveAspectRatio="none">
                      <defs>
                        <linearGradient id="earningsGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={lineColor} stopOpacity="0.3" />
                          <stop offset="100%" stopColor={lineColor} stopOpacity="0" />
                        </linearGradient>
                      </defs>
                      <path d={areaD} fill="url(#earningsGrad)" />
                      <path d={pathD} fill="none" stroke={lineColor} strokeWidth="1.5" />
                      {vals.length <= 20 && vals.map((v,i) => (
                        <circle key={i} cx={toX(i)} cy={toY(v)} r="2" fill={lineColor} />
                      ))}
                    </svg>
                  )}
                  <div className="flex justify-between mt-1">
                    <span className="text-xs text-gray-700">{displayPts.length > 0 ? new Date(displayPts[0].date).toLocaleDateString("en-US",{month:"short",day:"numeric"}) : ""}</span>
                    <span className="text-xs text-gray-700">{displayPts.length > 0 ? new Date(displayPts[displayPts.length-1].date).toLocaleDateString("en-US",{month:"short",day:"numeric"}) : ""}</span>
                  </div>
                </div>
                {/* Milestone axis */}
                <div className="flex flex-col justify-between py-4 pr-4 pl-2" style={{ minWidth: "52px" }}>
                  {[...visibleMilestones].reverse().map(m => (
                    <div key={m} className="flex items-center gap-1">
                      <div className="w-1.5 h-px" style={{ background: totalDollars>=m ? BRAND : "rgba(255,255,255,0.1)" }} />
                      <span className="text-xs font-black" style={{ color: totalDollars>=m ? BRAND : "#374151", fontSize: "9px", whiteSpace: "nowrap" }}>
                        {m>=1000?"$"+(m/1000)+"k":"$"+m}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            {/* Stats */}
            <div className="grid grid-cols-3 gap-3">
              {[{label:"This Month",val:"$"+thisMonth},{label:"Avg Tip",val:"$"+avgTip},{label:"Best Tip",val:"$"+bestTip}].map(s=>(
                <div key={s.label} className="rounded-xl p-3" style={{ background:"rgba(255,255,255,0.03)",border:"1px solid rgba(255,255,255,0.08)" }}>
                  <p className="text-xs text-gray-600 mb-1">{s.label}</p>
                  <p className="font-black text-white">{s.val}</p>
                </div>
              ))}
            </div>
            {/* Top Songs */}
            {(() => {
              const songMap: Record<string,{title:string;artist:string|null;total:number;count:number}> = {};
              allRequests.forEach(r => {
                if (!r.tip_amount||r.tip_amount===0) return;
                const key = r.song_title+(r.artist?"_"+r.artist:"");
                if (!songMap[key]) songMap[key]={title:r.song_title,artist:r.artist,total:0,count:0};
                songMap[key].total+=r.tip_amount; songMap[key].count++;
              });
              const top = Object.values(songMap).sort((a,b)=>b.total-a.total).slice(0,5);
              if (top.length===0) return null;
              return (
                <div>
                  <p className="text-xs uppercase tracking-widest text-gray-500 mb-3">Top Earning Songs</p>
                  <div className="rounded-2xl overflow-hidden" style={{background:"rgba(255,255,255,0.03)",border:"1px solid rgba(255,255,255,0.08)"}}>
                    {top.map((s,i)=>(
                      <div key={i} className="flex items-center justify-between px-4 py-3 border-b border-white/5 last:border-0">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <span className="text-xs font-black text-gray-600 w-4">#{i+1}</span>
                          <div className="min-w-0">
                            <p className="text-sm font-black text-white truncate">{s.title}</p>
                            {s.artist&&<p className="text-xs text-gray-600 truncate">{s.artist}</p>}
                          </div>
                        </div>
                        <div className="text-right ml-3 flex-shrink-0">
                          <p className="text-sm font-black" style={{color:BRAND}}>${s.total.toFixed(2)}</p>
                          <p className="text-xs text-gray-700">{s.count} tip{s.count!==1?"s":""}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
            {/* Milestone badges */}
            <div>
              <p className="text-xs uppercase tracking-widest text-gray-500 mb-3">Milestones</p>
              <div className="flex flex-wrap gap-2">
                {MILESTONES.map(m=>(
                  <div key={m} className="px-3 py-1.5 rounded-full text-xs font-black transition"
                    style={{background:totalDollars>=m?"rgba(0,151,167,0.15)":"rgba(255,255,255,0.03)",border:"1px solid "+(totalDollars>=m?BRAND:"rgba(255,255,255,0.08)"),color:totalDollars>=m?BRAND:"#374151"}}>
                    {totalDollars>=m?"✓ ":""}{m>=1000?"$"+(m/1000)+"k":"$"+m}
                  </div>
                ))}
              </div>
            </div>
            {/* Cashout / Payout Section */}
            <div className="rounded-2xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <p className="text-xs uppercase tracking-widest text-gray-500 mb-4">Payouts</p>
              {pendingTransfers.length > 0 ? (
                <div>
                  <p className="font-black text-white mb-1">💸 ${(pendingAmount/100).toFixed(2)} waiting</p>
                  <p className="text-xs text-gray-500 mb-4">Connect your bank to collect your tips.</p>
                  <button onClick={handleStripeConnect} disabled={stripeBusy} className="w-full py-4 rounded-xl font-black text-black text-sm tracking-widest uppercase transition disabled:opacity-50" style={{ background: "#FAC775" }}>
                    {stripeBusy ? "OPENING..." : "CONNECT BANK & CASH OUT"}
                  </button>
                </div>
              ) : stripeStatus?.payoutsEnabled ? (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="w-2 h-2 rounded-full" style={{ background: BRAND }} />
                    <p className="font-black text-sm" style={{ color: BRAND }}>Bank connected · Auto payouts active</p>
                  </div>
                  <p className="text-xs text-gray-600 mb-4">Tips payout to your bank on a rolling schedule. You can also request an instant payout from Stripe.</p>
                  <button
                    onClick={async () => {
                      const res = await fetch("/api/stripe/express-login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ djId }) });
                      const data = await res.json();
                      if (!data.url) return;
                      if (Capacitor.isNativePlatform()) {
                        await Browser.open({ url: data.url });
                      } else {
                        window.open(data.url, "_blank");
                      }
                    }}
                    className="w-full py-4 rounded-xl font-black text-white text-sm tracking-widest uppercase transition hover:opacity-90"
                    style={{ background: BRAND }}
                  >
                    CASH OUT → STRIPE DASHBOARD
                  </button>
                </div>
              ) : (
                <div>
                  <p className="font-black text-white mb-1">Connect your bank to cash out</p>
                  <p className="text-xs text-gray-600 mb-4">Stripe handles all verification and payouts. Takes about 5 minutes.</p>
                  <button onClick={handleStripeConnect} disabled={stripeBusy} className="w-full py-4 rounded-xl font-black text-white text-sm tracking-widest uppercase transition disabled:opacity-50" style={{ background: BRAND }}>
                    {stripeBusy ? "STARTING..." : "CONNECT BANK & CASH OUT"}
                  </button>
                </div>
              )}
            </div>
          </div>
          );
        })()}

        {/* HISTORY TAB */}
        {activeTab === "history" && (
          <div className="space-y-6">
            {/* Tips History */}
            <div>
              <p className="text-xs uppercase tracking-widest text-gray-500 mb-3">Tips History</p>
              <div className="rounded-2xl overflow-hidden" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
                {tips.length === 0 ? (
                  <p className="text-sm text-gray-600 text-center py-10">No tips yet</p>
                ) : (
                  <div className="divide-y divide-white/5 max-h-72 overflow-y-auto">
                    {tips.map((tip) => (
                      <div key={tip.id} className="flex items-center justify-between px-5 py-3">
                        <div>
                          <p className="font-black text-white">${(tip.amount / 100).toFixed(2)}</p>
                          <p className="text-xs text-gray-600">{new Date(tip.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}</p>
                        </div>
                        <span className="text-xs font-bold px-2.5 py-1 rounded-full" style={{ background: "rgba(0,151,167,0.15)", color: BRAND }}>Received</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Request History */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs uppercase tracking-widest text-gray-500">Request History</p>
                {allRequests.length > 0 && (
                  <button onClick={() => setClearHistoryModal(true)} disabled={clearingHistory}
                    className="text-xs font-black tracking-wider uppercase transition disabled:opacity-50"
                    style={{ color: "#4B5563" }}>
                    Clear History
                  </button>
                )}
              </div>

              <div className="rounded-2xl p-4 space-y-3" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
                {/* Search */}
                <input
                  type="text"
                  value={requestSearch}
                  onChange={(e) => setRequestSearch(e.target.value)}
                  placeholder="Search songs, artists..."
                  className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-white/25 transition"
                />

                {/* Filter Toggle */}
                <div className="flex items-center justify-between">
                  <button onClick={() => setShowFilters(!showFilters)} className="flex items-center gap-2 text-xs font-black tracking-wider uppercase transition" style={{ color: showFilters ? BRAND : "#4B5563" }}>
                    {showFilters ? "▲" : "▼"} Filters
                    {(filterStatus !== "all" || tipMin || tipMax) && <span className="w-1.5 h-1.5 rounded-full" style={{ background: BRAND }} />}
                  </button>
                  {(filterStatus !== "all" || tipMin || tipMax) && (
                    <button onClick={() => { setFilterStatus("all"); setTipMin(""); setTipMax(""); }} className="text-xs text-gray-600 hover:text-white transition">Clear filters</button>
                  )}
                </div>

                {showFilters && (
                  <div className="bg-black rounded-xl p-4 space-y-4 border border-white/8">
                    <div>
                      <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Status</p>
                      <div className="flex flex-wrap gap-2">
                        {["all", "played", "declined", "pending", "playing"].map((s) => (
                          <button key={s} onClick={() => setFilterStatus(s)} className="text-xs px-3 py-1.5 rounded-lg font-black transition capitalize" style={{ background: filterStatus === s ? BRAND : "rgba(255,255,255,0.05)", color: filterStatus === s ? "white" : "#6B7280", border: filterStatus === s ? "1px solid " + BRAND : "1px solid rgba(255,255,255,0.08)" }}>
                            {s === "all" ? "All" : s.charAt(0).toUpperCase() + s.slice(1)}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Tip Range</p>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center bg-zinc-900 border border-white/10 rounded-lg overflow-hidden flex-1">
                          <span className="pl-3 text-gray-500 text-sm">$</span>
                          <input type="number" min="0" value={tipMin} onChange={(e) => setTipMin(e.target.value)} placeholder="Min" className="flex-1 bg-transparent px-2 py-2.5 text-sm text-white focus:outline-none" />
                        </div>
                        <span className="text-gray-600 text-xs font-black">TO</span>
                        <div className="flex items-center bg-zinc-900 border border-white/10 rounded-lg overflow-hidden flex-1">
                          <span className="pl-3 text-gray-500 text-sm">$</span>
                          <input type="number" min="0" value={tipMax} onChange={(e) => setTipMax(e.target.value)} placeholder="Max" className="flex-1 bg-transparent px-2 py-2.5 text-sm text-white focus:outline-none" />
                        </div>
                      </div>
                      <p className="text-xs text-gray-700 mt-1">Leave blank to show all</p>
                    </div>
                  </div>
                )}

                {allRequests.length === 0 ? (
                  <p className="text-sm text-gray-600 text-center py-6">No requests yet</p>
                ) : filteredRequests.length === 0 ? (
                  <p className="text-sm text-gray-600 text-center py-6">No results match your filters</p>
                ) : (
                  <div className="divide-y divide-white/5 max-h-72 overflow-y-auto -mx-4 px-4">
                    {filteredRequests.map((req) => (
                      <div key={req.id} onClick={() => setSelectedRequest(req)} className="flex items-center justify-between py-3 cursor-pointer hover:bg-white/3 rounded-xl transition -mx-2 px-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-black text-white truncate">{req.song_title}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            {req.artist && <p className="text-xs text-gray-600 truncate">{req.artist}</p>}
                            <p className="text-xs text-gray-700">{new Date(req.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 ml-2 flex-shrink-0">
                          {(req.tip_amount ?? 0) > 0 && <span className="text-xs font-black" style={{ color: BRAND }}>${req.tip_amount}</span>}
                          <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: req.status === "played" ? "rgba(0,151,167,0.15)" : req.status === "playing" ? "rgba(250,199,117,0.15)" : req.status === "declined" ? "rgba(248,113,113,0.15)" : "rgba(255,255,255,0.05)", color: req.status === "played" ? BRAND : req.status === "playing" ? "#FAC775" : req.status === "declined" ? "#f87171" : "#6B7280" }}>
                            {req.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* BOOKINGS TAB */}
        {activeTab === "bookings" && (
          <div className="space-y-8">

            {/* Upcoming Events */}
            <div className="rounded-2xl p-5 space-y-4" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <p className="text-xs uppercase tracking-widest text-gray-500">Upcoming Shows</p>
              <p className="text-xs text-gray-600">Add your upcoming gigs so patrons know when and where to catch you next</p>

              {events.length > 0 && (
                <div className="space-y-2">
                  {events.map(ev => (
                    <div key={ev.id} className="rounded-xl p-3 space-y-2" style={{ background: "rgba(255,255,255,0.04)" }}>
                      <div className="flex items-center gap-3">
                        <div className="text-center min-w-[44px] flex-shrink-0">
                          <p className="text-xs font-black" style={{ color: BRAND }}>{new Date(ev.event_date + "T00:00:00").toLocaleDateString("en-US", { month: "short" }).toUpperCase()}</p>
                          <p className="text-lg font-black text-white">{new Date(ev.event_date + "T00:00:00").getDate()}</p>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-black text-white truncate">{ev.venue_name}</p>
                          <p className="text-xs text-gray-600 truncate">{ev.start_time ? ev.start_time.slice(0,5) : ""}{ev.description ? (ev.start_time ? " · " : "") + ev.description : ""}</p>
                        </div>
                        <button onClick={() => { setEditingEventId(editingEventId === ev.id ? null : ev.id); setEditingEventVenue(ev.venue_name); setEditingEventDate(ev.event_date); setEditingEventTime(ev.start_time || ""); setEditingEventDesc(ev.description || ""); }} className="text-gray-600 hover:text-white text-sm flex-shrink-0 px-1 transition">✏️</button>
                        <button onClick={() => handleDeleteEvent(ev.id)} className="text-gray-600 hover:text-red-400 text-lg leading-none flex-shrink-0 px-1 transition">×</button>
                      </div>
                      {editingEventId === ev.id && (
                        <div className="space-y-2 pt-2 border-t border-white/5">
                          <input type="text" value={editingEventVenue} onChange={e => setEditingEventVenue(e.target.value)} placeholder="Venue or event name" className="w-full bg-black border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-white/25" />
                          <div className="flex gap-2">
                            <input type="date" value={editingEventDate} onChange={e => setEditingEventDate(e.target.value)} className="flex-1 bg-black border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-white/25" />
                            <input type="time" value={editingEventTime} onChange={e => setEditingEventTime(e.target.value)} className="flex-1 bg-black border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-white/25" />
                          </div>
                          <input type="text" value={editingEventDesc} onChange={e => setEditingEventDesc(e.target.value)} placeholder="Description (optional)" className="w-full bg-black border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-white/25" />
                          <div className="flex gap-2">
                            <button onClick={() => handleSaveEvent(ev.id)} className="flex-1 py-2 rounded-lg text-xs font-black tracking-widest uppercase transition" style={{ background: "rgba(0,151,167,0.2)", color: "#0097A7", border: "1px solid rgba(0,151,167,0.3)" }}>Save</button>
                            <button onClick={() => setEditingEventId(null)} className="flex-1 py-2 rounded-lg text-xs font-black tracking-widest uppercase transition" style={{ background: "rgba(255,255,255,0.04)", color: "#6B7280", border: "1px solid rgba(255,255,255,0.08)" }}>Cancel</button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="border-t border-white/5 pt-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <input type="text" value={newEventVenue} onChange={(e) => setNewEventVenue(e.target.value)} placeholder="Venue or event name *"
                    className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
                  <input type="date" value={newEventDate} onChange={(e) => setNewEventDate(e.target.value)}
                    className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input type="time" value={newEventTime} onChange={(e) => setNewEventTime(e.target.value)}
                    className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
                  <input type="text" value={newEventDesc} onChange={(e) => setNewEventDesc(e.target.value)} placeholder="Note (optional)"
                    className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
                </div>
                <input type="text" value={newEventAddress} onChange={(e) => setNewEventAddress(e.target.value)} placeholder="Address (optional)"
                  className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
                <div>
                  <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Event Flyer / Artwork</p>
                  <div className="flex gap-2 items-center">
                    {newEventFlyer && <img src={newEventFlyer} alt="flyer" className="w-12 h-12 rounded-xl object-cover flex-shrink-0" />}
                    <label className="flex-1 cursor-pointer">
                      <span className="w-full block text-center py-2.5 rounded-xl text-xs font-black tracking-widest uppercase transition"
                        style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: uploadingFlyer ? "#0097A7" : "#9CA3AF" }}>
                        {uploadingFlyer ? "UPLOADING..." : newEventFlyer ? "CHANGE FLYER" : "UPLOAD FLYER"}
                      </span>
                      <input type="file" accept="image/*" className="hidden" disabled={uploadingFlyer} onChange={async (e) => {
                        const file = e.target.files?.[0]; if (!file || !djId) return;
                        setUploadingFlyer(true);
                        const ext = file.name.split(".").pop();
                        const path = djId + "/events/" + Date.now() + "." + ext;
                        const { error } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
                        if (!error) {
                          const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(path);
                          setNewEventFlyer(urlData.publicUrl);
                        }
                        setUploadingFlyer(false);
                      }} />
                    </label>
                  </div>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Video Highlights (YouTube / Instagram / TikTok)</p>
                  <div className="flex gap-2">
                    <input type="text" value={newEventHighlight} onChange={(e) => setNewEventHighlight(e.target.value)} placeholder="Paste a video URL"
                      className="flex-1 bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
                    <button type="button" onClick={() => {
                      if (newEventHighlight.trim() && newEventHighlights.length < 5) {
                        setNewEventHighlights(prev => [...prev, newEventHighlight.trim()]);
                        setNewEventHighlight("");
                      }
                    }} disabled={!newEventHighlight.trim() || newEventHighlights.length >= 5}
                      className="px-4 rounded-xl font-black text-xs text-white transition disabled:opacity-30 flex-shrink-0"
                      style={{ background: BRAND }}>
                      ADD
                    </button>
                  </div>
                  {newEventHighlights.length > 0 && (
                    <div className="mt-2 space-y-1">
                      {newEventHighlights.map((url, i) => (
                        <div key={i} className="flex items-center gap-2 rounded-xl px-3 py-2" style={{ background: "rgba(255,255,255,0.03)" }}>
                          <p className="text-xs text-gray-500 truncate flex-1">{url}</p>
                          <button onClick={() => setNewEventHighlights(prev => prev.filter((_, j) => j !== i))} className="text-gray-600 hover:text-red-400 text-sm flex-shrink-0">×</button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <button onClick={handleAddEvent} disabled={addingEvent || !newEventVenue.trim() || !newEventDate}
                  className="w-full py-3 rounded-xl font-black text-xs tracking-widest uppercase text-white transition disabled:opacity-40"
                  style={{ background: BRAND }}>
                  {addingEvent ? "ADDING..." : "+ ADD SHOW"}
                </button>
              </div>
            </div>

            {bookings.length === 0 ? (
              <div className="rounded-2xl p-10 text-center" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
                
                <p className="font-black text-white mb-2">No booking requests yet</p>
                <p className="text-xs text-gray-600">When someone books you for an event it will show up here</p>
              </div>
            ) : (
              <>
                {/* Pending Requests */}
                <div className="space-y-4">
                  <p className="text-xs uppercase tracking-widest text-gray-600">Pending Requests</p>
                  {bookings.filter(b => b.status === "pending").length === 0 ? (
                    <p className="text-xs text-gray-700">No new requests right now</p>
                  ) : (
                    bookings.filter(b => b.status === "pending").map((b) => (
                      <div key={b.id} className="rounded-2xl overflow-hidden" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
                        <div className="p-5">
                          <div className="flex items-start justify-between mb-4">
                            <div>
                              <p className="font-black text-white text-lg">{b.event_type}</p>
                              <p className="text-xs text-gray-500 mt-0.5">{new Date(b.event_date).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</p>
                            </div>
                            <span className="text-xs font-black px-3 py-1.5 rounded-full flex-shrink-0" style={{ background: "rgba(250,199,117,0.15)", color: "#FAC775" }}>NEW</span>

                          </div>
                        </div>
                        <div className="px-5 pb-5">
                          <div className="grid grid-cols-2 gap-3 mb-4">
                            {[
                              { label: "Location", value: b.location },
                              { label: "Hours", value: b.hours + " hrs" + (b.start_time ? " · " + b.start_time : "") },
                              { label: "Guests", value: b.guest_count ? "~" + b.guest_count + " people" : "Not specified" },
                              { label: "Budget", value: b.budget ? "$" + (b.budget / 100).toLocaleString() : "Not specified" },
                            ].map(item => (
                              <div key={item.label}>
                                <p className="text-xs text-gray-600 mb-0.5">{item.label}</p>
                                <p className="text-sm font-black text-white">{item.value}</p>
                              </div>
                            ))}
                          </div>
                          {b.vibe && (
                            <div className="mb-4">
                              <p className="text-xs text-gray-600 mb-1">Vibe</p>
                              <div className="flex flex-wrap gap-1.5">
                                {b.vibe.split(", ").map((v: string) => (
                                  <span key={v} className="text-xs px-2.5 py-1 rounded-full font-black" style={{ background: "rgba(0,151,167,0.1)", border: "1px solid rgba(0,151,167,0.2)", color: "#0097A7" }}>{v}</span>
                                ))}
                              </div>
                            </div>
                          )}
                          {b.notes && (
                            <div className="mb-4 p-3 rounded-xl" style={{ background: "rgba(255,255,255,0.03)" }}>
                              <p className="text-xs text-gray-600 mb-1">Notes</p>
                              <p className="text-sm text-gray-400">{b.notes}</p>
                            </div>
                          )}
                          <div className="border-t border-white/5 pt-4">
                            <p className="text-xs text-gray-600 mb-1">Contact</p>
                            <p className="font-black text-white">{b.contact_name}</p>
                            <p className="text-xs text-gray-500">{b.contact_email}</p>
                            {b.contact_phone && <p className="text-xs text-gray-500">{b.contact_phone}</p>}
                          </div>
                          <button onClick={(e) => { e.stopPropagation(); setExpandedBooking(expandedBooking === b.id ? null : b.id); }} className="w-full text-center py-2.5 text-xs font-bold transition rounded-lg mb-4" style={{ color: "#0097A7", background: "rgba(0,151,167,0.05)", border: "1px solid rgba(0,151,167,0.15)" }}>
                            {expandedBooking === b.id ? "Hide Details" : "See More Details"}
                          </button>
                          {expandedBooking === b.id && (
                          <div className="space-y-3 border-t border-white/5 pt-3 mb-4">
                            {b.music_vibes && b.music_vibes.length > 0 && (
                              <div>
                                <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Music Vibe</p>
                                <div className="flex flex-wrap gap-1">
                                  {b.music_vibes.map((v: string) => <span key={v} className="px-2 py-1 rounded-full text-xs font-bold" style={{ background: "rgba(0,151,167,0.1)", color: "#0097A7" }}>{v}</span>)}
                                </div>
                              </div>
                            )}
                            {b.equipment && b.equipment.length > 0 && (
                              <div>
                                <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Equipment Needed</p>
                                {b.equipment.map((eq: any, i: number) => (
                                  <div key={i} className="flex items-center gap-2 text-xs mb-1">
                                    <span style={{ color: "#0097A7" }}>&#10003;</span>
                                    <span className="text-white font-bold capitalize">{eq.item}</span>
                                    {eq.qty > 1 && <span className="text-gray-500">x{eq.qty}</span>}
                                    {eq.option && <span className="text-gray-500">({eq.option})</span>}
                                  </div>
                                ))}
                              </div>
                            )}
                            {b.services && b.services.length > 0 && (
                              <div>
                                <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Services Requested</p>
                                {b.services.map((svc: string, i: number) => (
                                  <div key={i} className="flex items-center gap-2 text-xs mb-1">
                                    <span style={{ color: "#0097A7" }}>&#10003;</span>
                                    <span className="text-white font-bold capitalize">{svc}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                            {b.must_play_songs && (
                              <div>
                                <p className="text-xs uppercase tracking-widest text-gray-600 mb-1">Must Play Songs</p>
                                <p className="text-xs text-gray-400">{b.must_play_songs}</p>
                              </div>
                            )}
                            {b.do_not_play && (
                              <div>
                                <p className="text-xs uppercase tracking-widest text-gray-600 mb-1">Do Not Play</p>
                                <p className="text-xs text-gray-400">{b.do_not_play}</p>
                              </div>
                            )}
                            {b.special_requests && (
                              <div>
                                <p className="text-xs uppercase tracking-widest text-gray-600 mb-1">Special Requests</p>
                                <p className="text-xs text-gray-400">{b.special_requests}</p>
                              </div>
                            )}
                            {b.indoor_outdoor && (
                              <div>
                                <p className="text-xs uppercase tracking-widest text-gray-600 mb-1">Setting</p>
                                <p className="text-xs text-white font-bold capitalize">{b.indoor_outdoor}</p>
                              </div>
                            )}
                            {!b.music_vibes && !b.equipment && !b.services && !b.must_play_songs && !b.do_not_play && !b.special_requests && !b.indoor_outdoor && (
                              <p className="text-xs text-gray-600 text-center">No additional details provided</p>
                            )}
                          </div>
                          )}
                          <div className="border-t border-white/5 pt-3">
                          </div>
                          <div className="flex gap-2 mt-4">
                            <button onClick={async () => {
                              await supabase.from("booking_requests").update({ status: "accepted" }).eq("id", b.id);
                              setBookings(prev => prev.map(x => x.id === b.id ? { ...x, status: "accepted" } : x));
                              if (b.is_public && djId) {
                                const { data: newEvent } = await supabase.from("dj_events").insert({
                                  dj_id: djId, venue_name: b.location, event_date: b.event_date,
                                  start_time: b.start_time || null, description: b.event_type,
                                }).select().single();
                                if (newEvent) setEvents(prev => [...prev, newEvent].sort((a, c) => a.event_date.localeCompare(c.event_date)));
                              }
                            }} className="flex-1 py-3 rounded-xl font-black text-sm text-white transition" style={{ background: "#0097A7" }}>
                              ✓ Accept
                            </button>
                            <button onClick={async () => {
                              await supabase.from("booking_requests").update({ status: "declined" }).eq("id", b.id);
                              setBookings(prev => prev.map(x => x.id === b.id ? { ...x, status: "declined" } : x));
                            }} className="flex-1 py-3 rounded-xl font-black text-sm transition" style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)", color: "#f87171" }}>
                              ✕ Decline
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Confirmed Shows */}
                {bookings.filter(b => b.status === "accepted").length > 0 && (
                  <div className="space-y-4">
                    <p className="text-xs uppercase tracking-widest text-gray-600">Confirmed Shows</p>
                    {bookings.filter(b => b.status === "accepted").map((b) => (
                      <div key={b.id} className="rounded-2xl overflow-hidden" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(0,151,167,0.4)" }}>
                        <div className="p-5">
                          <div className="flex items-start justify-between mb-3">
                            <div>
                              <p className="font-black text-white text-lg">{b.event_type}</p>
                              <p className="text-xs text-gray-500 mt-0.5">{new Date(b.event_date).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</p>
                            </div>
                            <span className="text-xs font-black px-3 py-1.5 rounded-full flex-shrink-0" style={{ background: "rgba(0,151,167,0.2)", color: "#0097A7" }}>CONFIRMED</span>
                          </div>
                          <div className="grid grid-cols-2 gap-3 mb-3">
                            {b.location && <div><p className="text-xs text-gray-600">Location</p><p className="text-sm font-black text-white">{b.location}</p></div>}
                            {b.hours && <div><p className="text-xs text-gray-600">Hours</p><p className="text-sm font-black text-white">{b.hours} hrs{b.start_time ? " | " + b.start_time : ""}</p></div>}
                            {b.guest_count && <div><p className="text-xs text-gray-600">Guests</p><p className="text-sm font-black text-white">~{b.guest_count} people</p></div>}
                            {b.dj_rate && <div><p className="text-xs text-gray-600">Your Rate</p><p className="text-sm font-black" style={{ color: "#0097A7" }}>${(b.dj_rate / 100).toFixed(0)}</p></div>}
                            {b.deposit_amount > 0 && <div><p className="text-xs text-gray-600">Deposit</p><p className="text-sm font-black text-white">${(b.deposit_amount / 100).toFixed(0)} ({b.deposit_type})</p></div>}
                          </div>
                          <div className="border-t border-white/5 pt-3">
                            <p className="text-xs text-gray-600 mb-1">Contact</p>
                            <p className="font-black text-white text-sm">{b.contact_name}</p>
                            <p className="text-xs text-gray-500">{b.contact_email}</p>
                            {b.contact_phone && <p className="text-xs text-gray-500">{b.contact_phone}</p>}
                          </div>

                          <button onClick={(e) => { e.stopPropagation(); setExpandedBooking(expandedBooking === b.id ? null : b.id); }} className="w-full text-center py-2.5 text-xs font-bold transition rounded-lg my-3" style={{ color: "#0097A7", background: "rgba(0,151,167,0.05)", border: "1px solid rgba(0,151,167,0.15)" }}>
                            {expandedBooking === b.id ? "Hide Details" : "See Full Details"}
                          </button>

                          {expandedBooking === b.id && (
                            <div className="space-y-3 border-t border-white/5 pt-3 mb-3">
                              {b.music_vibes && b.music_vibes.length > 0 && (
                                <div>
                                  <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Music Vibe</p>
                                  <div className="flex flex-wrap gap-1">
                                    {b.music_vibes.map((v: string) => <span key={v} className="px-2 py-1 rounded-full text-xs font-bold" style={{ background: "rgba(0,151,167,0.1)", color: "#0097A7" }}>{v}</span>)}
                                  </div>
                                </div>
                              )}
                              {b.equipment && b.equipment.length > 0 && (
                                <div>
                                  <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Equipment</p>
                                  {b.equipment.map((eq: any, i: number) => (
                                    <div key={i} className="flex items-center gap-2 text-xs mb-1">
                                      <span style={{ color: "#0097A7" }}>&#10003;</span>
                                      <span className="text-white font-bold capitalize">{eq.item}</span>
                                      {eq.qty > 1 && <span className="text-gray-500">x{eq.qty}</span>}
                                      {eq.option && <span className="text-gray-500">({eq.option})</span>}
                                    </div>
                                  ))}
                                </div>
                              )}
                              {b.services && b.services.length > 0 && (
                                <div>
                                  <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Services</p>
                                  {b.services.map((svc: string, i: number) => (
                                    <div key={i} className="flex items-center gap-2 text-xs mb-1">
                                      <span style={{ color: "#0097A7" }}>&#10003;</span>
                                      <span className="text-white font-bold capitalize">{svc}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                              {b.must_play_songs && (
                                <div>
                                  <p className="text-xs uppercase tracking-widest text-gray-600 mb-1">Must Play</p>
                                  <p className="text-xs text-gray-400">{b.must_play_songs}</p>
                                </div>
                              )}
                              {b.do_not_play && (
                                <div>
                                  <p className="text-xs uppercase tracking-widest text-gray-600 mb-1">Do Not Play</p>
                                  <p className="text-xs text-gray-400">{b.do_not_play}</p>
                                </div>
                              )}
                              {b.special_requests && (
                                <div>
                                  <p className="text-xs uppercase tracking-widest text-gray-600 mb-1">Special Requests</p>
                                  <p className="text-xs text-gray-400">{b.special_requests}</p>
                                </div>
                              )}
                              {b.indoor_outdoor && (
                                <div>
                                  <p className="text-xs uppercase tracking-widest text-gray-600 mb-1">Setting</p>
                                  <p className="text-xs text-white font-bold capitalize">{b.indoor_outdoor}</p>
                                </div>
                              )}
                              {b.notes && (
                                <div>
                                  <p className="text-xs uppercase tracking-widest text-gray-600 mb-1">Notes</p>
                                  <p className="text-xs text-gray-400">{b.notes}</p>
                                </div>
                              )}
                              {b.dj_notes && (
                                <div>
                                  <p className="text-xs uppercase tracking-widest text-gray-600 mb-1">Your Notes to Client</p>
                                  <p className="text-xs text-gray-400">{b.dj_notes}</p>
                                </div>
                              )}
                            </div>
                          )}
                          <p className="text-xs mt-3 mb-3" style={{ color: "#0097A7" }}>{b.is_public ? "✓ Public — visible on your profile calendar" : "Private event — not shown publicly"}</p>
                          <button onClick={async () => {
                            if (b.is_public) {
                              await supabase.from("dj_events").delete().eq("dj_id", djId).eq("venue_name", b.location).eq("event_date", b.event_date);
                              setEvents(prev => prev.filter(e => !(e.venue_name === b.location && e.event_date === b.event_date)));
                            }
                            await supabase.from("booking_requests").delete().eq("id", b.id);
                            setBookings(prev => prev.filter(x => x.id !== b.id));
                          }} className="w-full py-2.5 rounded-xl font-black text-xs tracking-widest uppercase transition" style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)", color: "#f87171" }}>
                            Cancel Show
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* PROFILE TAB */}
        {activeTab === "profile" && (
          <div className="space-y-6">
            {/* Photo + Basic Info */}
            <div className="rounded-2xl p-5 space-y-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <p className="text-xs uppercase tracking-widest text-gray-500">Photo</p>
              <div className="flex items-center gap-4">
                <div className="flex-shrink-0">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="Profile" className="w-20 h-20 rounded-2xl object-cover" />
                  ) : (
                    <div className="w-20 h-20 rounded-2xl flex items-center justify-center text-2xl font-black" style={{ background: "rgba(0,151,167,0.2)", color: BRAND }}>
                      {stageName ? stageName.charAt(0).toUpperCase() : "?"}
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-sm font-black mb-0.5">Profile Photo</p>
                  <p className="text-xs text-gray-600 mb-3">Shown on your DJ profile page</p>
                  <label className="cursor-pointer">
                    <span className="text-xs font-black tracking-wider px-4 py-2.5 rounded-xl transition" style={{ background: uploadingAvatar ? "#27272a" : BRAND, color: "white" }}>
                      {uploadingAvatar ? "UPLOADING..." : "UPLOAD PHOTO"}
                    </span>
                    <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} disabled={uploadingAvatar} />
                  </label>
                </div>
              </div>

              <div className="border-t border-white/5 pt-5 space-y-4">
                <p className="text-xs uppercase tracking-widest text-gray-500">Info</p>
                <div>
                  <p className="text-xs uppercase tracking-widest text-gray-600 mb-1.5">Stage Name</p>
                  <input type="text" value={stageName} onChange={(e) => setStageName(e.target.value)} placeholder="DJ Marcus X" className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-white/25 transition" />
                </div>
                <div>
                  <p className="text-xs uppercase tracking-widest text-gray-600 mb-1.5">URL Handle</p>
                  <div className="flex items-center bg-black border border-white/10 rounded-xl overflow-hidden">
                    <span className="px-4 py-3 text-xs text-gray-600 border-r border-white/10 whitespace-nowrap">geaux.fm/dj/</span>
                    <input type="text" value={urlSlug} onChange={(e) => setUrlSlug(sanitizeSlug(e.target.value))} placeholder="djmarcusx" className="flex-1 bg-transparent px-4 py-3 text-sm focus:outline-none transition" />
                  </div>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-widest text-gray-600 mb-1.5">Bio</p>
                  <textarea value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Tell patrons about your style..." rows={3} className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-white/25 transition resize-none" />
                </div>
              </div>

              <div className="border-t border-white/5 pt-5 space-y-3">
                <p className="text-xs uppercase tracking-widest text-gray-500">Genres</p>
                <div className="flex flex-wrap gap-2">
                  {genres.length === 0 && <p className="text-xs text-gray-600">No genres yet</p>}
                  {genres.map((genre) => (
                    <span key={genre} className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest px-3 py-1.5 rounded-full" style={{ background: "rgba(0,151,167,0.15)", border: "1px solid rgba(0,151,167,0.3)", color: BRAND }}>
                      {genre}
                      <button onClick={() => handleRemoveGenre(genre)} className="opacity-60 hover:opacity-100">×</button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input type="text" value={newGenre} onChange={(e) => setNewGenre(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddGenre())} placeholder="e.g. House, Afrobeats..." className="flex-1 bg-black border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-white/25 transition" />
                  <button onClick={handleAddGenre} className="px-5 py-3 rounded-xl text-xs font-black tracking-wider uppercase text-white transition" style={{ background: BRAND }}>ADD</button>
                </div>
              </div>

              <div className="border-t border-white/5 pt-5 space-y-3">
                <p className="text-xs uppercase tracking-widest text-gray-500">Socials</p>
                {[
                  { label: "Instagram", value: instagram, setter: setInstagram, placeholder: "username (no @)" },
                  { label: "TikTok", value: tiktok, setter: setTiktok, placeholder: "username (no @)" },
                  { label: "SoundCloud", value: soundcloud, setter: setSoundcloud, placeholder: "username" },
                  { label: "Spotify", value: spotify, setter: setSpotify, placeholder: "artist ID or username" },
                  { label: "Facebook", value: facebook, setter: setFacebook, placeholder: "page name" },
                  { label: "YouTube", value: youtube, setter: setYoutube, placeholder: "@channelname" },
                ].map((social) => (
                  <div key={social.label}>
                    <p className="text-xs uppercase tracking-widest text-gray-600 mb-1.5">{social.label}</p>
                    <input type="text" value={social.value} onChange={(e) => social.setter(e.target.value)} placeholder={social.placeholder} className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-white/25 transition" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* SETTINGS TAB */}
        {activeTab === "settings" && (
          <div className="space-y-6">
            {/* Payouts */}
            <div className="rounded-2xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <p className="text-xs uppercase tracking-widest text-gray-500 mb-4">Payouts</p>
              {!stripeStatus || !stripeStatus.connected ? (
                <>
                  <p className="font-black text-white mb-1">Connect your bank</p>
                  <p className="text-xs text-gray-600 mb-4">Stripe handles all verification and payouts. Takes about 5 minutes.</p>
                  <button onClick={handleStripeConnect} disabled={stripeBusy} className="px-6 py-3 rounded-xl font-black text-white text-sm tracking-wider uppercase transition disabled:opacity-50" style={{ background: BRAND }}>
                    {stripeBusy ? "STARTING..." : "CONNECT BANK ACCOUNT"}
                  </button>
                </>
              ) : stripeStatus.payoutsEnabled ? (
                <>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-2 h-2 rounded-full" style={{ background: BRAND }} />
                    <p className="font-black" style={{ color: BRAND }}>Connected & ready</p>
                  </div>
                  <p className="text-xs text-gray-600">Tips payout to your bank on a rolling schedule.</p>
                </>
              ) : stripeStatus.onboardingComplete ? (
                <>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse" />
                    <p className="font-black text-yellow-400">Verification pending</p>
                  </div>
                  <p className="text-xs text-gray-600 mb-4">Stripe is reviewing your info. Usually takes a few minutes to a few days.</p>
                  <button onClick={handleStripeConnect} disabled={stripeBusy} className="px-4 py-2 rounded-lg text-xs font-black text-gray-300 transition disabled:opacity-50" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }}>
                    {stripeBusy ? "..." : "VIEW DETAILS"}
                  </button>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-2 h-2 bg-yellow-400 rounded-full" />
                    <p className="font-black text-yellow-400">Onboarding incomplete</p>
                  </div>
                  <p className="text-xs text-gray-600 mb-4">You started but didn&apos;t finish. Pick up where you left off.</p>
                  <button onClick={handleStripeConnect} disabled={stripeBusy} className="px-6 py-3 rounded-xl font-black text-white text-sm tracking-wider uppercase transition disabled:opacity-50" style={{ background: BRAND }}>
                    {stripeBusy ? "OPENING..." : "FINISH ONBOARDING"}
                  </button>
                </>
              )}
            </div>

            {/* QR Code */}
            <div className="rounded-2xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <p className="text-xs uppercase tracking-widest text-gray-500 mb-4">Your QR Code</p>
              <p className="text-xs text-gray-600 mb-4">Display at your gig — patrons scan to request songs and tip you.</p>
              <div className="flex flex-col sm:flex-row items-center gap-6">
                <div className="bg-white p-4 rounded-2xl flex-shrink-0">
                  <QRCodeSVG value={"https://geaux.fm/dj/" + urlSlug} size={140} bgColor="#ffffff" fgColor="#000000" level="H" />
                </div>
                <div className="space-y-3 w-full">
                  <div>
                    <p className="font-black text-white mb-0.5">geaux.fm/dj/{urlSlug}</p>
                    <p className="text-xs text-gray-600">Your personal DJ link</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => { navigator.clipboard.writeText("https://geaux.fm/dj/" + urlSlug); setSaveMessage("Link copied!"); setTimeout(() => setSaveMessage(""), 2000); }}
                      className="flex-1 py-2.5 rounded-xl text-xs font-black tracking-wider uppercase text-white transition"
                      style={{ background: BRAND }}
                    >
                      COPY LINK
                    </button>
                    <button
                      onClick={() => setShowQRFullscreen(true)}
                      className="flex-1 py-2.5 rounded-xl text-xs font-black tracking-wider uppercase transition"
                      style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "white" }}
                    >
                      FULLSCREEN
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Account */}
            <div className="rounded-2xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <p className="text-xs uppercase tracking-widest text-gray-500 mb-4">Account</p>
              <p className="text-xs text-gray-600 mb-4">{djEmail}</p>
              <button onClick={handleSignOut} className="text-xs font-black text-red-500 hover:text-red-400 tracking-wider uppercase transition">Sign Out</button>
              <div className="mt-6 pt-6 border-t border-white/5">
                <a href="/feedback" className="text-xs font-bold transition hover:opacity-80" style={{ color: "#0097A7" }}>Submit Feedback or Feature Request</a>
              </div>
              <div className="mt-6 pt-6 border-t border-white/5">
                <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Danger Zone</p>
                <p className="text-xs text-gray-700 mb-3">Permanently delete your account and all associated data. This cannot be undone.</p>
                <button onClick={async () => {
                  if (!window.confirm("Are you sure you want to delete your account? This will permanently remove your profile, request history, and all data. This action cannot be undone.")) return;
                  if (!window.confirm("This is your last chance. Are you absolutely sure?")) return;
                  try {
                    const res = await fetch("/api/account/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId: djId }) });
                    const data = await res.json();
                    if (data.success) {
                      await supabase.auth.signOut();
                      window.location.href = "/";
                    } else {
                      alert("Error deleting account: " + (data.error || "Unknown error"));
                    }
                  } catch (err) { alert("Error deleting account. Please try again."); }
                }} className="px-4 py-2.5 rounded-xl text-xs font-black tracking-wider uppercase transition" style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)", color: "#f87171" }}>
                  DELETE ACCOUNT
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Request Detail Modal */}
      {selectedRequest && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4" onClick={() => setSelectedRequest(null)}>
          <div className="bg-zinc-950 border border-white/10 rounded-2xl w-full max-w-sm p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-5">
              <div>
                <p className="text-xs uppercase tracking-widest text-gray-600 mb-1">Song Request</p>
                <p className="text-xl font-black text-white">{selectedRequest.song_title}</p>
                {selectedRequest.artist && <p className="text-sm text-gray-500">{selectedRequest.artist}</p>}
              </div>
              <button onClick={() => setSelectedRequest(null)} className="text-gray-600 hover:text-white text-xl leading-none">×</button>
            </div>
            <div className="space-y-3">
              {selectedRequest.comment && (
                <div className="bg-white/5 rounded-xl p-4">
                  <p className="text-xs uppercase tracking-widest text-gray-600 mb-1">Message</p>
                  <p className="text-sm text-white italic">"{selectedRequest.comment}"</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white/5 rounded-xl p-3">
                  <p className="text-xs uppercase tracking-widest text-gray-600 mb-1">Tip</p>
                  <p className="text-lg font-black" style={{ color: (selectedRequest.tip_amount ?? 0) > 0 ? BRAND : "#4B5563" }}>
                    {(selectedRequest.tip_amount ?? 0) > 0 ? "$" + selectedRequest.tip_amount : "No tip"}
                  </p>
                </div>
                <div className="bg-white/5 rounded-xl p-3">
                  <p className="text-xs uppercase tracking-widest text-gray-600 mb-1">Status</p>
                  <p className="text-sm font-black capitalize" style={{ color: selectedRequest.status === "played" ? BRAND : selectedRequest.status === "playing" ? "#FAC775" : selectedRequest.status === "declined" ? "#f87171" : "#6B7280" }}>
                    {selectedRequest.status}
                  </p>
                </div>
              </div>
              <div className="bg-white/5 rounded-xl p-3">
                <p className="text-xs uppercase tracking-widest text-gray-600 mb-1">Received</p>
                <p className="text-sm text-white">{new Date(selectedRequest.created_at).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}</p>
              </div>
              <button onClick={() => setSelectedRequest(null)} className="w-full py-3 rounded-xl text-xs font-black tracking-wider uppercase text-white transition mt-2" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}>
                CLOSE
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Fullscreen */}
      {showQRFullscreen && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black" onClick={() => setShowQRFullscreen(false)}>
          <p className="text-xs uppercase tracking-widest text-gray-600 mb-8">Scan to request a song or tip</p>
          <div className="bg-white p-6 rounded-2xl mb-8">
            <QRCodeSVG value={"https://geaux.fm/dj/" + urlSlug} size={240} bgColor="#ffffff" fgColor="#000000" level="H" />
          </div>
          <p className="text-xl font-black mb-1">{stageName}</p>
          <p className="text-sm text-gray-600 mb-12">geaux.fm/dj/{urlSlug}</p>
          <p className="text-xs text-gray-700">Tap anywhere to close</p>
        </div>
      )}

      {confirmModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center px-6" onClick={() => setConfirmModal(null)}>
          <div className="bg-[#0a0a0a] border border-white/10 rounded-2xl p-6 w-full max-w-sm space-y-4" onClick={e => e.stopPropagation()}>
            <p className="text-white font-black text-base text-center">{confirmModal.message}</p>
            <div className="flex gap-3">
              <button onClick={() => setConfirmModal(null)} className="flex-1 py-3 rounded-xl font-black text-xs tracking-widest uppercase transition" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "#6B7280" }}>Cancel</button>
              <button onClick={() => { confirmModal.onConfirm(); setConfirmModal(null); }} className="flex-1 py-3 rounded-xl font-black text-xs tracking-widest uppercase transition" style={{ background: "rgba(248,113,113,0.12)", border: "1px solid rgba(248,113,113,0.3)", color: "#f87171" }}>Confirm</button>
            </div>
          </div>
        </div>
      )}
      {clearHistoryModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center px-6" onClick={() => { setClearHistoryModal(false); setClearStatuses([]); }}>
          <div className="bg-[#0a0a0a] border border-white/10 rounded-2xl p-6 w-full max-w-sm space-y-4" onClick={e => e.stopPropagation()}>
            <p className="text-white font-black text-base text-center">Clear Request History</p>
            <p className="text-xs text-gray-600 text-center">Select which requests to clear</p>
            <div className="space-y-2">
              {["played", "declined", "pending"].filter(s => allRequests.some(r => r.status === s)).map(s => (
                <button key={s} onClick={() => setClearStatuses(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s])}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-xl transition"
                  style={{ background: clearStatuses.includes(s) ? "rgba(0,151,167,0.1)" : "rgba(255,255,255,0.03)", border: clearStatuses.includes(s) ? "1px solid rgba(0,151,167,0.3)" : "1px solid rgba(255,255,255,0.08)" }}>
                  <div className="w-4 h-4 rounded flex items-center justify-center flex-shrink-0" style={{ background: clearStatuses.includes(s) ? "#0097A7" : "transparent", border: clearStatuses.includes(s) ? "1px solid #0097A7" : "1px solid rgba(255,255,255,0.2)" }}>
                    {clearStatuses.includes(s) && <span className="text-white text-xs font-black">✓</span>}
                  </div>
                  <span className="text-sm font-black capitalize" style={{ color: clearStatuses.includes(s) ? "white" : "#6B7280" }}>{s}</span>
                  <span className="ml-auto text-xs text-gray-600">{allRequests.filter(r => r.status === s).length} requests</span>
                </button>
              ))}
            </div>
            <div className="flex gap-3">
              <button onClick={() => { setClearHistoryModal(false); setClearStatuses([]); }}
                className="flex-1 py-3 rounded-xl font-black text-xs tracking-widest uppercase transition"
                style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "#6B7280" }}>Cancel</button>
              <button onClick={async () => {
                if (clearStatuses.length === 0) return;
                setClearingHistory(true);
                for (const s of clearStatuses) {
                  await supabase.from("song_requests").delete().eq("dj_id", djId).eq("status", s);
                }
                setAllRequests(prev => prev.filter(r => !clearStatuses.includes(r.status)));
                setRequests(prev => prev.filter(r => !clearStatuses.includes(r.status)));
                setClearingHistory(false);
                setSaveMessage("History cleared.");
                setTimeout(() => setSaveMessage(""), 3000);
                setClearHistoryModal(false);
                setClearStatuses([]);
              }} disabled={clearStatuses.length === 0 || clearingHistory}
                className="flex-1 py-3 rounded-xl font-black text-xs tracking-widest uppercase transition disabled:opacity-40"
                style={{ background: "rgba(248,113,113,0.12)", border: "1px solid rgba(248,113,113,0.3)", color: "#f87171" }}>
                {clearingHistory ? "Clearing..." : "Clear"}
              </button>
            </div>
          </div>
        </div>
      )}
      {activeTab === "submissions" && (
        <div className="px-4 pb-32 max-w-3xl mx-auto space-y-3">
          <div className="rounded-2xl p-4 mb-4" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Submission Fee</p>
                <p className="text-[10px] text-gray-600">{submissionFee > 0 ? "Artists pay $" + (submissionFee / 100).toFixed(2) + " per submission" : "Free submissions"}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-white font-bold text-sm">$</span>
                <input type="number" min="0" step="1" value={submissionFee > 0 ? (submissionFee / 100).toFixed(0) : ""} onChange={e => { const v = parseInt(e.target.value); setSubmissionFee(isNaN(v) ? 0 : v * 100); }} placeholder="0"
                  className="w-16 bg-black border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white text-center focus:outline-none focus:border-white/25 transition" />
                <button onClick={async () => {
                  await supabase.from("djs").update({ submission_fee: submissionFee, feedback_fee: feedbackFee }).eq("id", djId);
                  setSaveMessage("Fees updated!");
                  setTimeout(() => setSaveMessage(""), 3000);
                }} className="px-4 py-2.5 rounded-xl font-black text-[10px] tracking-widest uppercase" style={{ background: "rgba(0,151,167,0.12)", border: "1px solid rgba(0,151,167,0.3)", color: BRAND }}>
                  Save
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between mt-3 pt-3 border-t border-white/5">
              <div>
                <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Feedback Add-On</p>
                <p className="text-[10px] text-gray-600">{feedbackFee > 0 ? "Artists can pay $" + (feedbackFee / 100).toFixed(2) + " for feedback" : "No paid feedback"}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-white font-bold text-sm">$</span>
                <input type="number" min="0" step="1" value={feedbackFee > 0 ? (feedbackFee / 100).toFixed(0) : ""} onChange={e => { const v = parseInt(e.target.value); setFeedbackFee(isNaN(v) ? 0 : v * 100); }} placeholder="0"
                  className="w-16 bg-black border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white text-center focus:outline-none focus:border-white/25 transition" />
              </div>
            </div>
            {(submissionFee > 0 || feedbackFee > 0) && (!stripeStatus || !stripeStatus.payoutsEnabled) && (
              <p className="text-[10px] mt-2" style={{ color: "#f87171" }}>Connect Stripe in Settings to collect fees.</p>
            )}
          </div>
          <p className="text-xs text-gray-500 uppercase tracking-widest mb-4">Song Submissions</p>
          {submissions.length === 0 && <p className="text-sm text-gray-600 text-center py-12">No submissions yet. Artists can submit songs from your profile page.</p>}
          {submissions.map((sub) => {
            const isExpanded = expandedSubmission === sub.id;
            const versions: {label: string; url: string}[] = [];
            if (sub.original_url) versions.push({ label: "Original", url: sub.original_url });
            if (sub.clean_url) versions.push({ label: "Clean", url: sub.clean_url });
            if (sub.dirty_url) versions.push({ label: "Dirty", url: sub.dirty_url });
            if (sub.intro_url) versions.push({ label: "Intro", url: sub.intro_url });
            if (sub.eight_bar_url) versions.push({ label: "8-Bar Intro", url: sub.eight_bar_url });
            if (sub.acapella_url) versions.push({ label: "Acapella", url: sub.acapella_url });
            if (sub.instrumental_url) versions.push({ label: "Instrumental", url: sub.instrumental_url });
            return (
            <div key={sub.id} className="rounded-2xl overflow-hidden" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              {/* Collapsed Header */}
              <div className="p-4 space-y-2">
                <div className="flex items-center gap-3">
                  {sub.artwork_url ? <img src={sub.artwork_url} alt="" className="w-12 h-12 rounded-lg object-cover flex-shrink-0" /> : <div className="w-12 h-12 rounded-lg flex-shrink-0 flex items-center justify-center" style={{ background: "rgba(0,151,167,0.15)" }}><span style={{ color: BRAND }}>&#9835;</span></div>}
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-bold text-sm truncate">{sub.song_title}</p>
                    <p className="text-gray-400 text-xs truncate">{sub.artist_name}</p>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-lg flex-shrink-0" style={{
                    background: sub.status === "pending" ? "rgba(251,191,36,0.12)" : sub.status === "accepted" ? "rgba(34,197,94,0.12)" : "rgba(248,113,113,0.12)",
                    color: sub.status === "pending" ? "#fbbf24" : sub.status === "accepted" ? "#22c55e" : "#f87171"
                  }}>{sub.status}</span>
                </div>
                <WaveformPlayer src={sub.original_url} submissionId={sub.id} djId={djId || ""} songTitle={sub.song_title} artistName={sub.artist_name} compact />
              </div>

              {/* Expand/Collapse Button */}
              <button onClick={() => setExpandedSubmission(isExpanded ? null : sub.id)} className="w-full text-center py-2.5 text-xs font-bold transition rounded-lg mx-4 mb-3" style={{ color: "#0097A7", background: "rgba(0,151,167,0.05)", border: "1px solid rgba(0,151,167,0.15)", width: "calc(100% - 32px)" }}>
                {isExpanded ? "Hide Details" : "See Details"}
              </button>

              {/* Expanded Content */}
              {isExpanded && (
                <div className="px-4 pb-4 space-y-4 border-t border-white/5 pt-4">
                  {/* Song Info Pills */}
                  <div className="flex flex-wrap gap-1.5">
                    {sub.genre && <span className="text-[10px] px-2.5 py-1 rounded-full font-bold" style={{ background: "rgba(0,151,167,0.1)", border: "1px solid rgba(0,151,167,0.2)", color: "#0097A7" }}>{sub.genre}</span>}
                    {sub.bpm && <span className="text-[10px] px-2.5 py-1 rounded-full" style={{ background: "rgba(255,255,255,0.06)", color: "#9CA3AF" }}>{sub.bpm} BPM</span>}
                    {sub.song_key && <span className="text-[10px] px-2.5 py-1 rounded-full" style={{ background: "rgba(255,255,255,0.06)", color: "#9CA3AF" }}>Key: {sub.song_key}</span>}
                  </div>

                  {sub.feedback_requested && (
                    <div className="flex items-center gap-2 p-2.5 rounded-xl" style={{ background: "rgba(251,191,36,0.08)", border: "1px solid rgba(251,191,36,0.2)" }}>
                      <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: "#fbbf24" }}>Feedback Requested</span>
                      {sub.feedback_fee_paid > 0 && <span className="text-[10px] text-gray-500">Paid ${(sub.feedback_fee_paid / 100).toFixed(2)}</span>}
                    </div>
                  )}

                  {/* Waveform Player with Timestamped Feedback */}
                  <WaveformPlayer src={sub.original_url} submissionId={sub.id} djId={djId || ""} songTitle={sub.song_title} artistName={sub.artist_name} overallFeedback={sub.dj_feedback} />

                  {/* Overall Feedback */}
                  <div className="rounded-xl p-4 space-y-2" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
                    <p className="text-xs uppercase tracking-widest text-gray-500">Overall Feedback</p>
                    {sub.dj_feedback && !(overallFeedback[sub.id]) && (
                      <p className="text-xs text-gray-300 pb-1">{sub.dj_feedback}</p>
                    )}
                    <textarea value={overallFeedback[sub.id] ?? ""} onChange={e => setOverallFeedback(prev => ({ ...prev, [sub.id]: e.target.value }))}
                      placeholder={sub.dj_feedback ? "Update your feedback..." : "Your overall thoughts on this track..."}
                      rows={2}
                      className="w-full bg-black border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-white/25 transition resize-none" />
                    <button disabled={!overallFeedback[sub.id]?.trim() || savingFeedback === sub.id} onClick={async () => {
                      setSavingFeedback(sub.id);
                      await supabase.from("song_submissions").update({ dj_feedback: overallFeedback[sub.id].trim() }).eq("id", sub.id);
                      setSubmissions(prev => prev.map(s => s.id === sub.id ? { ...s, dj_feedback: overallFeedback[sub.id].trim() } : s));
                      setOverallFeedback(prev => ({ ...prev, [sub.id]: "" }));
                      setSavingFeedback(null);
                      setSaveMessage("Feedback saved!");
                      setTimeout(() => setSaveMessage(""), 3000);
                    }} className="w-full py-2.5 rounded-xl font-black text-[10px] tracking-widest uppercase disabled:opacity-30 transition" style={{ background: "rgba(0,151,167,0.12)", border: "1px solid rgba(0,151,167,0.3)", color: BRAND }}>
                      {savingFeedback === sub.id ? "Saving..." : sub.dj_feedback ? "Update Feedback" : "Save Feedback"}
                    </button>
                  </div>

                  {/* File Versions */}
                  {versions.length > 0 && (
                    <div className="space-y-3">
                      <p className="text-xs uppercase tracking-widest text-gray-600">Versions</p>
                      {versions.map((v) => (
                        <div key={v.label} className="rounded-xl p-3 space-y-2" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-white font-bold">{v.label}</span>
                            <div className="flex gap-1.5">
                              <a href={v.url} download className="text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-lg" style={{ background: "rgba(0,151,167,0.1)", color: BRAND }}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{display:"inline"}}><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg></a>
                              <button onClick={() => handleShareFile(v.url, sub.artist_name + " - " + sub.song_title + " (" + v.label + ")")} className="text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-lg" style={{ background: "rgba(255,255,255,0.06)", color: "#9CA3AF" }}>Share</button>
                            </div>
                          </div>
                          <WaveformPlayer src={v.url} submissionId={sub.id + "-" + v.label} djId={djId || ""} songTitle={sub.song_title} artistName={sub.artist_name} compact />
                        </div>
                      ))}
                      <div className="flex gap-2">
                        <a href={sub.original_url} download className="flex-1 py-3 rounded-xl font-black text-xs tracking-widest uppercase text-center" style={{ background: "rgba(0,151,167,0.08)", border: "1px solid rgba(0,151,167,0.2)", color: BRAND }}>
                          Download All
                        </a>
                        <button onClick={() => handleShareAll(versions, sub.song_title, sub.artist_name)} className="flex-1 py-3 rounded-xl font-black text-xs tracking-widest uppercase" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", color: "#9CA3AF" }}>
                          Share All
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Artist Info */}
                  <div className="rounded-xl p-4 space-y-3" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
                    <p className="text-xs uppercase tracking-widest text-gray-500">Artist</p>
                    <p className="text-sm font-bold text-white">{sub.artist_name}</p>
                    {sub.message && <p className="text-xs text-gray-400 italic">&quot;{sub.message}&quot;</p>}
                    {sub.artist_email && <p className="text-xs text-gray-400">{sub.artist_email}</p>}
                    {sub.artist_phone && <a href={"tel:" + sub.artist_phone} className="text-xs block" style={{ color: BRAND }}>{sub.artist_phone}</a>}
                    {(sub.artist_instagram || sub.artist_tiktok || sub.artist_soundcloud || sub.artist_spotify) && (
                      <div className="flex flex-wrap gap-1.5">
                        {sub.artist_instagram && <a href={"https://instagram.com/" + sub.artist_instagram.replace("@", "")} target="_blank" rel="noreferrer" className="text-[10px] px-2.5 py-1 rounded-full font-bold" style={{ background: "rgba(0,151,167,0.1)", color: BRAND }}>IG: @{sub.artist_instagram.replace("@", "")}</a>}
                        {sub.artist_tiktok && <a href={"https://tiktok.com/@" + sub.artist_tiktok.replace("@", "")} target="_blank" rel="noreferrer" className="text-[10px] px-2.5 py-1 rounded-full font-bold" style={{ background: "rgba(0,151,167,0.1)", color: BRAND }}>TikTok: @{sub.artist_tiktok.replace("@", "")}</a>}
                        {sub.artist_soundcloud && <a href={"https://soundcloud.com/" + sub.artist_soundcloud} target="_blank" rel="noreferrer" className="text-[10px] px-2.5 py-1 rounded-full font-bold" style={{ background: "rgba(0,151,167,0.1)", color: BRAND }}>SC: {sub.artist_soundcloud}</a>}
                        {sub.artist_spotify && <a href={sub.artist_spotify.startsWith("http") ? sub.artist_spotify : "https://open.spotify.com/search/" + sub.artist_spotify} target="_blank" rel="noreferrer" className="text-[10px] px-2.5 py-1 rounded-full font-bold" style={{ background: "rgba(0,151,167,0.1)", color: BRAND }}>Spotify</a>}
                      </div>
                    )}
                    <p className="text-[10px] text-gray-700">Submitted {new Date(sub.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</p>
                  </div>

                  {/* Accept / Decline */}
                  {sub.status === "pending" && (
                    <div className="flex gap-2 pt-1">
                      <button onClick={async () => {
                        await supabase.from("song_submissions").update({ status: "accepted" }).eq("id", sub.id);
                        setSubmissions(prev => prev.map(s => s.id === sub.id ? { ...s, status: "accepted" } : s));
                        setSaveMessage("Submission accepted!");
                        setTimeout(() => setSaveMessage(""), 3000);
                      }} className="flex-1 py-2.5 rounded-xl font-black text-xs tracking-widest uppercase" style={{ background: "rgba(0,151,167,0.12)", border: "1px solid rgba(0,151,167,0.3)", color: BRAND }}>
                        Accept
                      </button>
                      <button onClick={async () => {
                        await supabase.from("song_submissions").update({ status: "declined" }).eq("id", sub.id);
                        setSubmissions(prev => prev.map(s => s.id === sub.id ? { ...s, status: "declined" } : s));
                        setSaveMessage("Submission declined");
                        setTimeout(() => setSaveMessage(""), 3000);
                      }} className="flex-1 py-2.5 rounded-xl font-black text-xs tracking-widest uppercase" style={{ background: "rgba(248,113,113,0.06)", border: "1px solid rgba(248,113,113,0.2)", color: "#f87171" }}>
                        Decline
                      </button>
                    </div>
                  )}
                  {/* Delete */}
                  <button onClick={async () => {
                    if (!confirm("Delete this submission? This cannot be undone.")) return;
                    await supabase.from("song_submissions").delete().eq("id", sub.id);
                    setSubmissions(prev => prev.filter(s => s.id !== sub.id));
                    setExpandedSubmission(null);
                    setSaveMessage("Submission deleted");
                    setTimeout(() => setSaveMessage(""), 3000);
                  }} className="w-full text-center py-2 text-[10px] font-bold uppercase tracking-widest transition rounded-lg" style={{ color: "#f87171" }}>
                    Delete Submission
                  </button>
                </div>
              )}
            </div>
            );
          })}
        </div>
      )}

      {activeTab === "inbox" && (
        <div className="px-4 pb-32 max-w-3xl mx-auto">
          <DJInbox djId={djId || ""} />
        </div>
      )}

      {/* Bottom Bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-black py-4 px-6 border-t border-white/5 z-10">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-4">
          <p className={"text-xs flex-1 " + (saveMessage.startsWith("Error") ? "text-red-400" : "text-gray-600")} style={{ color: saveMessage === "Saved!" || saveMessage.includes("complete") || saveMessage.includes("copied") ? BRAND : undefined }}>{saveMessage}</p>
          {activeTab === "profile" && (
            <button onClick={handleSave} disabled={saving} className="px-8 py-3.5 bg-white text-black font-black tracking-wider text-sm rounded-xl hover:bg-gray-100 transition disabled:opacity-50">
              {saving ? "SAVING..." : "SAVE CHANGES"}
            </button>
          )}
          {activeTab === "live" && (
            <button onClick={handleSave} disabled={saving} className="px-8 py-3.5 bg-white text-black font-black tracking-wider text-sm rounded-xl hover:bg-gray-100 transition disabled:opacity-50">
              {saving ? "SAVING..." : "SAVE CHANGES"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!);
const BRAND = "#0097A7";
const TIP_OPTIONS = [2, 5, 10, 20];

type SpotifyTrack = {
  id: string;
  name: string;
  artists: { name: string }[];
  album: { name: string; images: { url: string }[] };
  popularity: number;
};

type Props = {
  djId: string;
  djName: string;
  djSlug: string;
  onClose: () => void;
  startAtTip?: boolean;
};

function CheckoutForm({ amount, djName, onSuccess, onCancel }: {
  amount: number; djName: string; onSuccess: () => void; onCancel: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async () => {
    if (!stripe || !elements) return;
    setProcessing(true);
    setError("");
    const { error: submitError } = await elements.submit();
    if (submitError) { setError(submitError.message || "Payment failed"); setProcessing(false); return; }
    const { error: confirmError } = await stripe.confirmPayment({ elements, redirect: "if_required" });
    if (confirmError) { setError(confirmError.message || "Payment failed"); setProcessing(false); }
    else { onSuccess(); }
    // Request is inserted by webhook after payment succeeds
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-5">
        <div>
          <p className="text-xs uppercase tracking-widest text-gray-500 mb-0.5">Sending tip to</p>
          <p className="font-black text-white text-lg">${amount} → {djName}</p>
        </div>
        <button onClick={onCancel} className="text-gray-600 hover:text-white text-2xl leading-none transition">×</button>
      </div>
      <PaymentElement />
      {error && <p className="text-red-400 text-xs mt-3">{error}</p>}
      <button
        onClick={handleSubmit}
        disabled={processing}
        className="w-full mt-5 py-4 rounded-xl font-black tracking-widest text-white text-sm transition disabled:opacity-50"
        style={{ background: BRAND }}
      >
        {processing ? "PROCESSING..." : "TIP $" + amount}
      </button>
    </div>
  );
}

export default function RequestModal({ djId, djName, djSlug, onClose, startAtTip = false }: Props) {
  const [step, setStep] = useState<"song" | "tip" | "payment" | "success">(startAtTip ? "tip" : "song");
  const [songTitle, setSongTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [album, setAlbum] = useState("");
  const [patronName, setPatronName] = useState("");
  const [message, setMessage] = useState("");
  const [tipChoice, setTipChoice] = useState<"add" | "skip" | null>(null);
  const [tipAmount, setTipAmount] = useState(0);
  const [customTip, setCustomTip] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Unified search panel
  const [activeField, setActiveField] = useState<"song" | "artist" | "album" | null>(null);
  const [songResults, setSongResults] = useState<SpotifyTrack[]>([]);
  const [artistResults, setArtistResults] = useState<string[]>([]);
  const [albumResults, setAlbumResults] = useState<{ name: string; artist: string; artwork: string; id: string }[]>([]);
  const [searching, setSearching] = useState(false);
  const [panelTitle, setPanelTitle] = useState("");

  const justSelected = useRef(false);
  const isTipOnly = startAtTip;

  const searchSpotify = useCallback(async (q: string, type: string) => {
    if (q.trim().length < 2) return null;
    const res = await fetch("/api/spotify/search?q=" + encodeURIComponent(q) + "&type=" + type);
    return res.json();
  }, []);

  // Song search
  useEffect(() => {
    if (justSelected.current || activeField !== "song") return;
    if (songTitle.trim().length < 2) { setSongResults([]); return; }
    const t = setTimeout(async () => {
      setSearching(true);
      const term = artist.trim() ? songTitle.trim() + " artist:" + artist.trim() : songTitle.trim();
      const data = await searchSpotify(term, "track");
      const tracks = (data?.tracks?.items || []).sort((a: SpotifyTrack, b: SpotifyTrack) => b.popularity - a.popularity);
      setSongResults(tracks);
      setPanelTitle(tracks.length + " songs");
      setSearching(false);
    }, 350);
    return () => clearTimeout(t);
  }, [songTitle, activeField]);

  // Artist search
  useEffect(() => {
    if (justSelected.current || activeField !== "artist") return;
    if (artist.trim().length < 2) { setArtistResults([]); setSongResults([]); return; }
    const t = setTimeout(async () => {
      setSearching(true);
      const [artData, songData] = await Promise.all([
        searchSpotify(artist.trim(), "artist"),
        searchSpotify("artist:" + artist.trim(), "track"),
      ]);
      const names = (artData?.artists?.items || []).map((r: any) => r.name).filter((v: string, i: number, a: string[]) => a.indexOf(v) === i);
      const tracks = (songData?.tracks?.items || []).sort((a: SpotifyTrack, b: SpotifyTrack) => b.popularity - a.popularity);
      setArtistResults(names);
      setSongResults(tracks);
      setPanelTitle(names.length + " artists");
      setSearching(false);
    }, 350);
    return () => clearTimeout(t);
  }, [artist, activeField]);

  // Album search
  useEffect(() => {
    if (justSelected.current || activeField !== "album") return;
    if (album.trim().length < 2) { setAlbumResults([]); return; }
    const t = setTimeout(async () => {
      setSearching(true);
      const data = await searchSpotify(album.trim(), "album");
      const albums = (data?.albums?.items || []).map((r: any) => ({
        id: r.id,
        name: r.name,
        artist: r.artists?.[0]?.name || "",
        artwork: r.images?.[1]?.url || r.images?.[0]?.url || "",
      }));
      setAlbumResults(albums);
      setPanelTitle(albums.length + " albums");
      setSearching(false);
    }, 350);
    return () => clearTimeout(t);
  }, [album, activeField]);

  const handleSelectSong = (track: SpotifyTrack) => {
    justSelected.current = true;
    setSongTitle(track.name);
    setArtist(track.artists?.[0]?.name || "");
    setAlbum(track.album?.name || "");
    setSongResults([]);
    setArtistResults([]);
    setActiveField(null);
    setTimeout(() => { justSelected.current = false; }, 500);
  };

  const handleSelectArtist = (name: string) => {
    justSelected.current = true;
    setArtist(name);
    setArtistResults([]);
    // Keep song results showing for this artist
    setPanelTitle(songResults.length + " songs by " + name);
    setActiveField("song");
    setTimeout(() => { justSelected.current = false; }, 500);
  };

  const handleSelectAlbum = async (alb: { name: string; artist: string; id: string }) => {
    justSelected.current = true;
    // Batch: keep panel showing, switch to loading songs immediately
    setAlbum(alb.name);
    setArtist(alb.artist);
    setAlbumResults([]);
    setPanelTitle("Loading " + alb.name + "...");
    setSearching(true);
    const data = await searchSpotify("album:" + alb.name + " artist:" + alb.artist, "track");
    const tracks = (data?.tracks?.items || []).sort((a: SpotifyTrack, b: SpotifyTrack) => b.popularity - a.popularity);
    // Single state flush — no intermediate empty state
    setSearching(false);
    setSongResults(tracks);
    setActiveField("song");
    setPanelTitle(tracks.length + " songs · " + alb.name);
    setTimeout(() => { justSelected.current = false; }, 500);
  };

  const clearPanel = () => {
    setActiveField(null);
    setSongResults([]);
    setArtistResults([]);
    setAlbumResults([]);
  };

  const showPanel = activeField !== null && (searching || songResults.length > 0 || artistResults.length > 0 || albumResults.length > 0);

  const submitRequest = async (finalTip: number) => {
    setSubmitting(true);
    setError("");
    const commentParts = [];
    if (patronName.trim()) commentParts.push("From: " + patronName.trim());
    if (message.trim()) commentParts.push(message.trim());
    const comment = commentParts.join(" — ") || null;
    const { data: { user } } = await supabase.auth.getUser();
    let patronId = null;
    if (user) {
      const { data: patronRow } = await supabase.from("patrons").select("id").eq("id", user.id).single();
      if (patronRow) patronId = user.id;
    }
    const { error: insertError } = await supabase.from("song_requests").insert({
      dj_id: djId, status: "pending", tip_amount: finalTip,
      song_title: isTipOnly ? "[Tip only]" : songTitle.trim(),
      artist: isTipOnly ? null : (artist.trim() || null),
      comment: isTipOnly ? (patronName.trim() ? "Tip from " + patronName.trim() : "Tip") : comment,
      patron_id: patronId,
    });
    setSubmitting(false);
    if (insertError) { setError(insertError.message); return false; }
    return true;
  };

  const startStripePayment = async (amount: number) => {
    setSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      let patronId = null;
      if (user) {
        const { data: patronRow } = await supabase.from("patrons").select("id").eq("id", user.id).single();
        if (patronRow) patronId = user.id;
      }
      const res = await fetch("/api/stripe/create-payment-intent", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ djId, amount: Math.round(amount * 100), songTitle: songTitle.trim(), artist: artist.trim() || null, comment: message.trim() || null, patronName: patronName.trim() || null, patronId }),
      });
      const data = await res.json();
      if (data.clientSecret) { setClientSecret(data.clientSecret); setStep("payment"); }
      else { setError(data.error || "Could not start payment"); setStep("success"); }
    } catch { setError("Could not connect to payment service"); setStep("success"); }
    setSubmitting(false);
  };

  const handleSongPageAction = async () => {
    if (!songTitle.trim()) { setError("Song title is required"); return; }
    setError("");
    if (tipChoice === "skip") { const ok = await submitRequest(0); if (ok) setStep("success"); }
    else if (tipChoice === "add") { setStep("tip"); }
  };

  const handlePickTip = async (amount: number) => {
    setTipAmount(amount);
    const ok = await submitRequest(amount);
    if (!ok) return;
    await startStripePayment(amount);
  };

  const handleCustomTip = async () => {
    const amt = parseFloat(customTip);
    if (isNaN(amt) || amt < 1) { setError("Enter a valid amount ($1+)"); return; }
    setTipAmount(amt);
    const ok = await submitRequest(amt);
    if (!ok) return;
    await startStripePayment(amt);
  };

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div
        className="bg-black rounded-t-2xl sm:rounded-2xl w-full sm:max-w-md flex flex-col"
        style={{ border: "1px solid rgba(0,151,167,0.3)", height: "92vh", maxHeight: "92vh" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5 flex-shrink-0">
          <div>
            <p className="text-xs uppercase tracking-widest font-bold" style={{ color: BRAND }}>
              {isTipOnly ? "Tipping" : "Requesting from"}
            </p>
            <p className="font-black text-white">{djName}</p>
          </div>
          <button onClick={onClose} className="text-gray-600 hover:text-white text-2xl leading-none transition">×</button>
        </div>

        {/* Content */}
        <div className="overflow-y-auto flex-1">
          <div className="px-5 py-5 space-y-4">

            {step === "song" && (
              <>
                {/* Song input */}
                <div>
                  <label className="text-xs uppercase tracking-widest text-gray-600 block mb-2">Song Title *</label>
                  <input
                    type="text"
                    value={songTitle}
                    onChange={(e) => { setSongTitle(e.target.value); setActiveField("song"); }}
                    onFocus={() => { if (songTitle.length >= 2) setActiveField("song"); }}
                    placeholder="What do you want to hear?"
                    autoFocus
                    className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition"
                  />
                  {/* Song results - right below song input */}
                  {activeField === "song" && songResults.length > 0 && !album && (
                    <div className="rounded-xl overflow-hidden mt-1" style={{ border: "1px solid rgba(255,255,255,0.08)", background: "#0a0a0a" }}>
                      <div className="flex items-center justify-between px-4 py-2 border-b border-white/5">
                        <p className="text-xs font-black uppercase tracking-widest" style={{ color: BRAND }}>{songResults.length} songs</p>
                        <button onClick={clearPanel} className="text-gray-600 hover:text-white text-lg leading-none">×</button>
                      </div>
                      <div className="max-h-52 overflow-y-auto">
                        {songResults.map((track) => (
                          <button key={track.id} onClick={() => handleSelectSong(track)}
                            className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition border-b border-white/5 last:border-0 text-left">
                            {track.album?.images?.[2]?.url ? <img src={track.album.images[2].url} alt="" className="w-10 h-10 rounded-lg flex-shrink-0" /> : <div className="w-10 h-10 rounded-lg bg-black flex-shrink-0" />}
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-black text-white truncate">{track.name}</p>
                              <p className="text-xs text-gray-500 truncate">{track.artists?.[0]?.name} · {track.album?.name}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Artist input */}
                <div>
                  <label className="text-xs uppercase tracking-widest text-gray-600 block mb-2">Artist</label>
                  <input
                    type="text"
                    value={artist}
                    onChange={(e) => { setArtist(e.target.value); setActiveField("artist"); }}
                    onFocus={() => { if (artist.length >= 2) setActiveField("artist"); }}
                    placeholder="Who's it by? (optional)"
                    className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition"
                  />
                  {/* Artist + song results - right below artist input */}
                  {activeField === "artist" && (artistResults.length > 0 || songResults.length > 0 || searching) && (
                    <div className="rounded-xl overflow-hidden mt-1" style={{ border: "1px solid rgba(255,255,255,0.08)", background: "#0a0a0a" }}>
                      <div className="flex items-center justify-between px-4 py-2 border-b border-white/5">
                        <p className="text-xs font-black uppercase tracking-widest" style={{ color: searching ? "#6B7280" : BRAND }}>
                          {searching ? "Searching..." : panelTitle}
                        </p>
                        <button onClick={clearPanel} className="text-gray-600 hover:text-white text-lg leading-none">×</button>
                      </div>
                      {artistResults.length > 0 && (
                        <div className="border-b border-white/5">
                          <p className="text-xs uppercase tracking-widest text-gray-700 px-4 pt-2 pb-1">Artists</p>
                          {artistResults.slice(0, 4).map((name, i) => (
                            <button key={i} onClick={() => handleSelectArtist(name)}
                              className="w-full px-4 py-2.5 text-left text-sm font-bold text-white hover:bg-white/5 transition border-b border-white/5 last:border-0 flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-black flex-shrink-0" style={{ background: "rgba(0,151,167,0.2)", color: BRAND }}>
                                {name.charAt(0)}
                              </div>
                              {name}
                            </button>
                          ))}
                        </div>
                      )}
                      {songResults.length > 0 && (
                        <div className="max-h-48 overflow-y-auto">
                          <p className="text-xs uppercase tracking-widest text-gray-700 px-4 pt-2 pb-1">Top Songs</p>
                          {songResults.map((track) => (
                            <button key={track.id} onClick={() => handleSelectSong(track)}
                              className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition border-b border-white/5 last:border-0 text-left">
                              {track.album?.images?.[2]?.url ? <img src={track.album.images[2].url} alt="" className="w-10 h-10 rounded-lg flex-shrink-0" /> : <div className="w-10 h-10 rounded-lg bg-black flex-shrink-0" />}
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-black text-white truncate">{track.name}</p>
                                <p className="text-xs text-gray-500 truncate">{track.artists?.[0]?.name} · {track.album?.name}</p>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Album input */}
                <div>
                  <label className="text-xs uppercase tracking-widest text-gray-600 block mb-2">Album</label>
                  <input
                    type="text"
                    value={album}
                    onChange={(e) => { setAlbum(e.target.value); setActiveField("album"); }}
                    onFocus={() => { if (album.length >= 2) setActiveField("album"); }}
                    placeholder="Search by album to browse songs"
                    className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition"
                  />
                  {/* Album results - right below album input */}
                  {activeField === "album" && (albumResults.length > 0 || searching) && (
                    <div className="rounded-xl overflow-hidden mt-1" style={{ border: "1px solid rgba(255,255,255,0.08)", background: "#0a0a0a" }}>
                      <div className="flex items-center justify-between px-4 py-2 border-b border-white/5">
                        <p className="text-xs font-black uppercase tracking-widest" style={{ color: searching ? "#6B7280" : BRAND }}>
                          {searching ? "Searching..." : panelTitle}
                        </p>
                        <button onClick={clearPanel} className="text-gray-600 hover:text-white text-lg leading-none">×</button>
                      </div>
                      <div className="max-h-52 overflow-y-auto">
                        {albumResults.map((alb) => (
                          <button key={alb.id} onClick={() => handleSelectAlbum(alb)}
                            className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition border-b border-white/5 last:border-0 text-left">
                            {alb.artwork ? <img src={alb.artwork} alt="" className="w-10 h-10 rounded-lg flex-shrink-0" /> : <div className="w-10 h-10 rounded-lg bg-black flex-shrink-0" />}
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-black text-white truncate">{alb.name}</p>
                              <p className="text-xs text-gray-500 truncate">{alb.artist}</p>
                            </div>
                            <span className="text-xs text-gray-600">→</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {/* Song results from album - right below album input */}
                  {activeField === "song" && songResults.length > 0 && album && (
                    <div className="rounded-xl overflow-hidden mt-1" style={{ border: "1px solid rgba(255,255,255,0.08)", background: "#0a0a0a" }}>
                      <div className="flex items-center justify-between px-4 py-2 border-b border-white/5">
                        <p className="text-xs font-black uppercase tracking-widest" style={{ color: BRAND }}>{panelTitle}</p>
                        <button onClick={clearPanel} className="text-gray-600 hover:text-white text-lg leading-none">×</button>
                      </div>
                      <div className="max-h-52 overflow-y-auto">
                        {songResults.map((track) => (
                          <button key={track.id} onClick={() => handleSelectSong(track)}
                            className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition border-b border-white/5 last:border-0 text-left">
                            {track.album?.images?.[2]?.url ? <img src={track.album.images[2].url} alt="" className="w-10 h-10 rounded-lg flex-shrink-0" /> : <div className="w-10 h-10 rounded-lg bg-black flex-shrink-0" />}
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-black text-white truncate">{track.name}</p>
                              <p className="text-xs text-gray-500 truncate">{track.artists?.[0]?.name}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Name */}
                <div>
                  <label className="text-xs uppercase tracking-widest text-gray-600 block mb-2">Your Name</label>
                  <input
                    type="text"
                    value={patronName}
                    onChange={(e) => setPatronName(e.target.value)}
                    placeholder="So the DJ knows who to thank (optional)"
                    className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition"
                  />
                </div>

                {/* Message */}
                <div>
                  <label className="text-xs uppercase tracking-widest text-gray-600 block mb-2">Message</label>
                  <textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Say hi, dedicate it, whatever (optional)"
                    rows={2}
                    className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition resize-none"
                  />
                </div>

                {/* Tip choice */}
                <div>
                  <p className="text-xs uppercase tracking-widest text-gray-600 text-center mb-3">Want to tip the DJ?</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={() => setTipChoice("skip")} className="py-3 rounded-xl font-black text-xs tracking-wider transition"
                      style={{ background: tipChoice === "skip" ? "rgba(0,151,167,0.15)" : "rgba(255,255,255,0.04)", border: "1px solid " + (tipChoice === "skip" ? BRAND : "rgba(255,255,255,0.08)"), color: tipChoice === "skip" ? BRAND : "#6B7280" }}>
                      SKIP TIP
                    </button>
                    <button onClick={() => setTipChoice("add")} className="py-3 rounded-xl font-black text-xs tracking-wider transition"
                      style={{ background: tipChoice === "add" ? "rgba(0,151,167,0.15)" : "rgba(255,255,255,0.04)", border: "1px solid " + (tipChoice === "add" ? BRAND : "rgba(255,255,255,0.08)"), color: tipChoice === "add" ? BRAND : "#6B7280" }}>
                      ADD TIP
                    </button>
                  </div>
                </div>

                {error && <p className="text-xs text-red-400">{error}</p>}

                <button
                  onClick={handleSongPageAction}
                  disabled={submitting || tipChoice === null}
                  className="w-full py-4 rounded-xl font-black tracking-widest text-sm text-white transition disabled:opacity-40"
                  style={{ background: tipChoice === null ? "#1a1a1a" : BRAND, border: tipChoice === null ? "1px solid rgba(255,255,255,0.05)" : "none" }}
                >
                  {tipChoice === null ? "SKIP OR ADD TIP ABOVE" : tipChoice === "skip" ? (submitting ? "SUBMITTING..." : "SEND REQUEST") : "NEXT →"}
                </button>
              </>
            )}

            {step === "tip" && (
              <div className="space-y-5">
                <div className="text-center pt-2">
                  <p className="text-2xl font-black text-white mb-1">{isTipOnly ? "Send a tip" : "Add a tip"}</p>
                  <p className="text-sm text-gray-500">{isTipOnly ? "Show the DJ some love" : "Move your request up the queue"}</p>
                </div>
                {isTipOnly && (
                  <div>
                    <label className="text-xs uppercase tracking-widest text-gray-600 block mb-2">Your Name (optional)</label>
                    <input type="text" value={patronName} onChange={(e) => setPatronName(e.target.value)} placeholder="So the DJ knows who to thank"
                      className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  {TIP_OPTIONS.map((amt) => (
                    <button key={amt} onClick={() => setTipAmount(amt)} disabled={submitting}
                      className="py-5 rounded-xl font-black text-2xl transition disabled:opacity-50"
                      style={{
                        background: tipAmount === amt ? "rgba(0,151,167,0.25)" : "rgba(0,151,167,0.08)",
                        border: "2px solid " + (tipAmount === amt ? BRAND : "rgba(0,151,167,0.2)"),
                        color: "white",
                        transform: tipAmount === amt ? "scale(1.03)" : "scale(1)",
                      }}>
                      ${amt}
                    </button>
                  ))}
                </div>
                {tipAmount > 0 && (
                  <button onClick={() => handlePickTip(tipAmount)} disabled={submitting}
                    className="w-full py-4 rounded-xl font-black tracking-widest text-white text-sm transition disabled:opacity-40"
                    style={{ background: BRAND }}>
                    {submitting ? "PROCESSING..." : "CONTINUE — $" + tipAmount}
                  </button>
                )}
                <div>
                  <p className="text-xs uppercase tracking-widest text-gray-600 text-center mb-3">Custom amount</p>
                  <div className="flex gap-2">
                    <div className="flex-1 bg-black border border-white/10 rounded-xl flex items-center overflow-hidden">
                      <span className="pl-4 text-gray-500">$</span>
                      <input type="number" min="1" value={customTip} onChange={(e) => setCustomTip(e.target.value)} placeholder="0"
                        className="flex-1 bg-transparent px-2 py-3 text-sm text-white focus:outline-none" />
                    </div>
                    <button onClick={handleCustomTip} disabled={submitting || !customTip}
                      className="px-5 rounded-xl font-black text-sm text-white transition disabled:opacity-30"
                      style={{ background: BRAND }}>
                      SEND
                    </button>
                  </div>
                </div>
                {!isTipOnly && (
                  <button onClick={async () => { const ok = await submitRequest(0); if (ok) setStep("success"); }} disabled={submitting}
                    className="w-full py-2 text-gray-600 text-xs hover:text-gray-400 transition">
                    {submitting ? "Submitting..." : "Skip tip, just send request"}
                  </button>
                )}
                {error && <p className="text-xs text-red-400 text-center">{error}</p>}
              </div>
            )}

            {step === "payment" && clientSecret && (
              <Elements stripe={stripePromise} options={{ clientSecret, appearance: { theme: "night", variables: { colorPrimary: BRAND } } }}>
                <CheckoutForm amount={tipAmount} djName={djName} onSuccess={() => setStep("success")} onCancel={() => setStep("tip")} />
              </Elements>
            )}

            {step === "success" && (
              <div className="text-center py-12">
                <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6" style={{ background: "rgba(0,151,167,0.15)" }}>
                  <span className="text-4xl" style={{ color: BRAND }}>✓</span>
                </div>
                <p className="text-2xl font-black text-white mb-2">{isTipOnly ? "Tip sent!" : "Request sent!"}</p>
                <p className="text-sm text-gray-500 mb-8">{tipAmount > 0 ? "$" + tipAmount + " tip sent to " + djName : "Sent to " + djName}</p>
                <div className="space-y-2">
                  <button onClick={() => { window.location.href = "/dj/" + djSlug; }}
                    className="w-full py-4 rounded-xl font-black tracking-widest text-white text-sm transition"
                    style={{ background: BRAND }}>
                    GO TO {djName.toUpperCase()}&apos;S PAGE
                  </button>
                  <button onClick={onClose}
                    className="w-full py-3 rounded-xl font-black text-xs tracking-widest uppercase transition"
                    style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "#9CA3AF" }}>
                    Stay in My Portal
                  </button>
                  <button onClick={() => { window.location.href = "/"; }}
                    className="w-full py-2 text-gray-700 text-xs hover:text-gray-500 transition">
                    Go Home
                  </button>
                </div>
              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState, useEffect, useRef } from "react";

type iTunesResult = {
  trackName: string;
  artistName: string;
  artworkUrl60: string;
};
import { supabase } from "../lib/supabase";
import { loadStripe } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!);
const BRAND = "#00897B";
const TIP_OPTIONS = [2, 5, 10, 20];

type Props = {
  djId: string;
  djName: string;
  djSlug: string;
  onClose: () => void;
  startAtTip?: boolean;
};

function CheckoutForm({ amount, djName, onSuccess, onCancel }: {
  amount: number;
  djName: string;
  onSuccess: () => void;
  onCancel: () => void;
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
    if (submitError) {
      setError(submitError.message || "Payment failed");
      setProcessing(false);
      return;
    }
    const { error: confirmError } = await stripe.confirmPayment({
      elements,
      redirect: "if_required",
    });
    if (confirmError) {
      setError(confirmError.message || "Payment failed");
      setProcessing(false);
    } else {
      onSuccess();
    }
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <p className="text-gray-400 text-sm">
          Sending <span className="text-white font-bold">${amount}</span> tip to {djName}
        </p>
        <button onClick={onCancel} className="text-gray-500 hover:text-white text-2xl leading-none">×</button>
      </div>
      <PaymentElement />
      {error && <p className="text-red-400 text-xs mt-3">{error}</p>}
      <button
        onClick={handleSubmit}
        disabled={processing || !stripe}
        className="w-full mt-6 py-3 rounded font-bold tracking-wider text-white text-sm transition disabled:opacity-50"
        style={{ background: BRAND }}
      >
        {processing ? "PROCESSING..." : `TIP $${amount}`}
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
  const [tipAmount, setTipAmount] = useState<number>(0);
  const [customTip, setCustomTip] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [songSuggestions, setSongSuggestions] = useState<iTunesResult[]>([]);
  const [showSongSuggestions, setShowSongSuggestions] = useState(false);
  const [artistSuggestions, setArtistSuggestions] = useState<string[]>([]);
  const [albumSuggestions, setAlbumSuggestions] = useState<{name: string; artist: string; artwork: string}[]>([]);
  const [showAlbumSuggestions, setShowAlbumSuggestions] = useState(false);
  const [showArtistSuggestions, setShowArtistSuggestions] = useState(false);
  const [searchingTunes, setSearchingTunes] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const artistRef = useRef<HTMLDivElement>(null);
  const albumRef = useRef<HTMLDivElement>(null);
  const justSelected = useRef(false);

  const isTipOnly = startAtTip;

  useEffect(() => {
    if (justSelected.current) {
      return;
    }
    if (songTitle.trim().length < 2) {
      setSongSuggestions([]);
      return;
    }
    const timeout = setTimeout(async () => {
      try {
        const res = await fetch(
          "https://itunes.apple.com/search?term=" + encodeURIComponent(songTitle.trim()) + "&entity=song&limit=50"
        );
        const data = await res.json();
        setSongSuggestions(data.results || []);
        setShowSongSuggestions(true);
      } catch {}
    }, 400);
    return () => clearTimeout(timeout);
  }, [songTitle]);

  useEffect(() => {
    if (album.trim().length < 2) {
      setAlbumSuggestions([]);
      return;
    }
    const timeout = setTimeout(async () => {
      try {
        const res = await fetch(
          "https://itunes.apple.com/search?term=" + encodeURIComponent(album.trim()) + "&entity=album&limit=20&sort=popular"
        );
        const data = await res.json();
        const albums = (data.results || []).map((r: any) => ({
          name: r.collectionName,
          artist: r.artistName,
          artwork: r.artworkUrl60,
        }));
        setAlbumSuggestions(albums);
        setShowAlbumSuggestions(true);
      } catch {}
    }, 400);
    return () => clearTimeout(timeout);
  }, [album]);

  useEffect(() => {
    if (justSelected.current) {
      return;
    }
    if (artist.trim().length < 2) {
      setArtistSuggestions([]);
      return;
    }
    const timeout = setTimeout(async () => {
      try {
        const res = await fetch(
          "https://itunes.apple.com/search?term=" + encodeURIComponent(artist.trim()) + "&entity=musicArtist&limit=50"
        );
        const data = await res.json();
        const names = (data.results || []).map((r: any) => r.artistName).filter((v: string, i: number, a: string[]) => a.indexOf(v) === i);
        setArtistSuggestions(names);
        setShowArtistSuggestions(true);

        // Also pre-load songs for this artist showing recent first
        if (songTitle.trim().length < 2) {
          const [popRes, recRes] = await Promise.all([
            fetch("https://itunes.apple.com/search?term=" + encodeURIComponent(artist.trim()) + "&entity=song&limit=25&sort=popular"),
            fetch("https://itunes.apple.com/search?term=" + encodeURIComponent(artist.trim()) + "&entity=song&limit=25&sort=recent"),
          ]);
          const [popData, recData] = await Promise.all([popRes.json(), recRes.json()]);
          const seen = new Set<number>();
          const combined = [...(recData.results || []), ...(popData.results || [])].filter((r: any) => {
            if (seen.has(r.trackId)) return false;
            seen.add(r.trackId);
            return true;
          });
          setSongSuggestions(combined);
        }
      } catch {}
    }, 400);
    return () => clearTimeout(timeout);
  }, [artist]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSongSuggestions(false);
      }
      if (artistRef.current && !artistRef.current.contains(e.target as Node)) {
        setShowArtistSuggestions(false);
      }
      if (albumRef.current && !albumRef.current.contains(e.target as Node)) {
        setShowAlbumSuggestions(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const handleSelectSong = (result: iTunesResult) => {
    justSelected.current = true;
    setSongTitle(result.trackName);
    setArtist(result.artistName);
    setAlbum((result as any).collectionName || "");
    setShowSongSuggestions(false);
    setShowArtistSuggestions(false);
    setSongSuggestions([]);
    setArtistSuggestions([]);
    setTimeout(() => { justSelected.current = false; }, 1000);
  };

  const handleSelectAlbum = async (albumName: string, artistName: string) => {
    justSelected.current = true;
    setAlbum(albumName);
    setArtist(artistName);
    // Keep album dropdown visible but show loading state
    setAlbumSuggestions([]);
    try {
      const res = await fetch(
        "https://itunes.apple.com/search?term=" + encodeURIComponent(albumName + " " + artistName) + "&entity=song&limit=50&sort=popular"
      );
      const data = await res.json();
      const albumSongs = (data.results || []).filter((r: any) => r.collectionName?.toLowerCase() === albumName.toLowerCase());
      const songs = albumSongs.length > 0 ? albumSongs : data.results || [];
      // Immediately show songs in the song dropdown
      setSongSuggestions(songs);
      setShowAlbumSuggestions(false);
      setShowSongSuggestions(true);
    } catch {
      setShowAlbumSuggestions(false);
    }
    setTimeout(() => { justSelected.current = false; }, 1000);
  };

  const handleSongPageAction = async () => {
    if (!songTitle.trim()) {
      setError("Song title is required");
      return;
    }
    setError("");
    if (tipChoice === "skip" || tipChoice === null) {
      const ok = await submitRequest(0);
      if (ok) setStep("success");
    } else {
      setStep("tip");
    }
  };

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
      const { data: patronRow } = await supabase
        .from("patrons")
        .select("id")
        .eq("id", user.id)
        .single();
      if (patronRow) patronId = user.id;
    }

    const insertData: Record<string, unknown> = {
      dj_id: djId,
      status: "pending",
      tip_amount: finalTip,
      song_title: isTipOnly ? "[Tip only]" : songTitle.trim(),
      artist: isTipOnly ? null : (artist.trim() || null),
      comment: isTipOnly
        ? (patronName.trim() ? "Tip from " + patronName.trim() : "Tip")
        : comment,
      patron_id: patronId,
    };

    const { error: insertError } = await supabase.from("song_requests").insert(insertData);
    setSubmitting(false);

    if (insertError) {
      setError(insertError.message);
      return false;
    }
    return true;
  };

  const handlePickTip = async (amount: number) => {
    setTipAmount(amount);
    const ok = await submitRequest(amount);
    if (!ok) return;
    await startStripePayment(amount);
  };

  const handleCustomTip = async () => {
    const amt = parseFloat(customTip);
    if (isNaN(amt) || amt < 1) {
      setError("Enter a valid amount ($1+)");
      return;
    }
    setTipAmount(amt);
    const ok = await submitRequest(amt);
    if (!ok) return;
    await startStripePayment(amt);
  };

  const startStripePayment = async (amount: number) => {
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/stripe/create-payment-intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ djId, amount: Math.round(amount * 100) }),
      });
      const data = await res.json();
      if (data.clientSecret) {
        setClientSecret(data.clientSecret);
        setStep("payment");
      } else {
        setError(data.error || "Could not start payment");
        setStep("success");
      }
    } catch {
      setError("Could not connect to payment service");
      setStep("success");
    }
    setSubmitting(false);
  };

  const handleSkipTip = async () => {
    const ok = await submitRequest(0);
    if (ok) setStep("success");
  };

  return (
    <div
      className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="bg-zinc-950 rounded-t-2xl sm:rounded-2xl w-full sm:max-w-md max-h-[90vh] overflow-y-auto flex flex-col"
        style={{ border: "1px solid " + BRAND + "4D" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5 flex-shrink-0">
          <div>
            <p className="text-[10px] tracking-[0.25em] uppercase font-medium" style={{ color: BRAND }}>
              {isTipOnly ? "Tipping" : "Requesting from"}
            </p>
            <p className="text-sm font-bold text-white">{djName}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-2xl leading-none">×</button>
        </div>

        <div className="flex-1 px-5 py-5">

          {step === "song" && (
            <div className="space-y-4">
              <div ref={searchRef} className="relative">
                <label className="text-[10px] uppercase tracking-widest text-gray-500 block mb-2">Song Title *</label>
                <input
                  type="text"
                  value={songTitle}
                  onChange={(e) => { setSongTitle(e.target.value); setShowSongSuggestions(true); }}
                  placeholder="What do you want to hear?"
                  autoFocus
                  style={{ color: "white" }}
                  className="w-full bg-zinc-900 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none transition"
                />
                {showSongSuggestions && songSuggestions.length > 0 && (
                  <div className="absolute z-50 w-full bg-zinc-900 border border-white/10 rounded-lg mt-1 shadow-2xl">
                    <div className="flex items-center justify-between px-4 py-2 border-b border-white/5">
                      <p className="text-xs text-gray-500 uppercase tracking-widest">{songSuggestions.length} results</p>
                      <button type="button" onClick={() => { setShowSongSuggestions(false); setSongSuggestions([]); }} className="text-gray-500 hover:text-white text-lg leading-none">×</button>
                    </div>
                    <div className="max-h-64 overflow-y-auto">
                      {songSuggestions.map((result, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => handleSelectSong(result)}
                          className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition border-b border-white/5 last:border-0 text-left"
                        >
                          <img src={result.artworkUrl60} alt="" className="w-10 h-10 rounded flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-white truncate">{result.trackName}</p>
                            <p className="text-xs text-gray-400 truncate">{result.artistName}</p>
                            <p className="text-xs text-gray-600 truncate">{(result as any).collectionName}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div ref={artistRef} className="relative">
                <label className="text-[10px] uppercase tracking-widest text-gray-500 block mb-2">Artist</label>
                <input
                  type="text"
                  value={artist}
                  onChange={(e) => { setArtist(e.target.value); setShowArtistSuggestions(true); }}
                  placeholder="Who's it by? (optional)"
                  style={{ color: "white" }}
                  className="w-full bg-zinc-900 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none transition"
                />
                {showArtistSuggestions && artistSuggestions.length > 0 && (
                  <div className="absolute z-50 w-full bg-zinc-900 border border-white/10 rounded-lg mt-1 shadow-2xl">
                    <div className="flex items-center justify-between px-4 py-2 border-b border-white/5">
                      <p className="text-xs text-gray-500 uppercase tracking-widest">Suggestions</p>
                      <button type="button" onClick={() => { setShowArtistSuggestions(false); setArtistSuggestions([]); }} className="text-gray-500 hover:text-white text-lg leading-none">×</button>
                    </div>
                    <div className="max-h-48 overflow-y-auto">
                      {artistSuggestions.map((name, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => { justSelected.current = true; setArtist(name); setShowArtistSuggestions(false); }}
                          className="w-full px-4 py-3 text-left text-sm text-white hover:bg-white/5 transition border-b border-white/5 last:border-0"
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div ref={albumRef} className="relative">
                <label className="text-[10px] uppercase tracking-widest text-gray-500 block mb-2">Album (optional)</label>
                <input
                  type="text"
                  value={album}
                  onChange={(e) => { setAlbum(e.target.value); setShowAlbumSuggestions(true); }}
                  placeholder="Album name (auto-fills when you pick a song)"
                  style={{ color: "white" }}
                  className="w-full bg-zinc-900 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none transition"
                />
                {showAlbumSuggestions && albumSuggestions.length > 0 && (
                  <div className="absolute z-50 w-full bg-zinc-900 border border-white/10 rounded-lg mt-1 shadow-2xl">
                    <div className="flex items-center justify-between px-4 py-2 border-b border-white/5">
                      <p className="text-xs text-gray-500 uppercase tracking-widest">Albums — tap to see songs</p>
                      <button type="button" onClick={() => { setShowAlbumSuggestions(false); setAlbumSuggestions([]); }} className="text-gray-500 hover:text-white text-lg leading-none">×</button>
                    </div>
                    <div className="max-h-64 overflow-y-auto">
                      {albumSuggestions.length === 0 && (
                        <div className="px-4 py-3 text-xs text-gray-500">Loading songs...</div>
                      )}
                      {albumSuggestions.map((alb, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => handleSelectAlbum(alb.name, alb.artist)}
                          className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition border-b border-white/5 last:border-0 text-left"
                        >
                          <img src={alb.artwork} alt="" className="w-10 h-10 rounded flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-white truncate">{alb.name}</p>
                            <p className="text-xs text-gray-400 truncate">{alb.artist}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-widest text-gray-500 block mb-2">Your Name</label>
                <input
                  type="text"
                  value={patronName}
                  onChange={(e) => setPatronName(e.target.value)}
                  placeholder="So the DJ knows who to thank (optional)"
                  style={{ color: "white" }}
                  className="w-full bg-zinc-900 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none transition"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-widest text-gray-500 block mb-2">Message</label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Say hi, dedicate it, whatever (optional)"
                  rows={2}
                  style={{ color: "white" }}
                  className="w-full bg-zinc-900 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none transition resize-none"
                />
              </div>
              <div className="pt-2">
                <p className="text-[10px] uppercase tracking-widest text-gray-500 block mb-2 text-center">Want to tip the DJ?</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTipChoice("skip")}
                    className="py-3 rounded font-bold tracking-wider text-xs transition"
                    style={{
                      background: tipChoice === "skip" ? "rgba(0, 137, 123, 0.15)" : "transparent",
                      border: "1px solid " + (tipChoice === "skip" ? BRAND : "rgba(255, 255, 255, 0.15)"),
                      color: tipChoice === "skip" ? BRAND : "#aaa",
                    }}
                  >
                    SKIP TIP
                  </button>
                  <button
                    type="button"
                    onClick={() => setTipChoice("add")}
                    className="py-3 rounded font-bold tracking-wider text-xs transition"
                    style={{
                      background: tipChoice === "add" ? "rgba(0, 137, 123, 0.15)" : "transparent",
                      border: "1px solid " + (tipChoice === "add" ? BRAND : "rgba(255, 255, 255, 0.15)"),
                      color: tipChoice === "add" ? BRAND : "#aaa",
                    }}
                  >
                    ADD TIP
                  </button>
                </div>
              </div>
              {error && <p className="text-xs text-red-400">{error}</p>}
              <button
                onClick={handleSongPageAction}
                disabled={submitting || tipChoice === null}
                className="w-full text-white font-bold tracking-wider text-sm py-4 rounded transition disabled:opacity-40"
                style={{ background: tipChoice === null ? "#3a5d4d" : BRAND }}
              >
                {tipChoice === null
                  ? "PICK SKIP OR ADD TIP ABOVE"
                  : tipChoice === "skip"
                  ? (submitting ? "SUBMITTING..." : "SUBMIT REQUEST")
                  : "NEXT →"}
              </button>
            </div>
          )}

          {step === "tip" && (
            <div className="space-y-5">
              <div className="text-center">
                <p className="text-2xl font-semibold text-white mb-1">
                  {isTipOnly ? "Send a tip" : "Pick an amount"}
                </p>
                <p className="text-sm text-gray-400">
                  {isTipOnly ? "DJs love it" : "Add to your request"}
                </p>
              </div>
              {isTipOnly && (
                <div>
                  <label className="text-[10px] uppercase tracking-widest text-gray-500 block mb-2">Your Name (optional)</label>
                  <input
                    type="text"
                    value={patronName}
                    onChange={(e) => setPatronName(e.target.value)}
                    placeholder="So the DJ knows who to thank"
                    style={{ color: "white" }}
                    className="w-full bg-zinc-900 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none transition"
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                {TIP_OPTIONS.map((amount) => (
                  <button
                    key={amount}
                    onClick={() => handlePickTip(amount)}
                    disabled={submitting}
                    className="font-bold text-lg py-4 rounded transition disabled:opacity-50"
                    style={{
                      background: "rgba(0, 137, 123, 0.1)",
                      border: "1px solid rgba(0, 137, 123, 0.4)",
                      color: "white",
                    }}
                  >
                    ${amount}
                  </button>
                ))}
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-widest text-gray-500 block mb-2 text-center">Or custom amount</p>
                <div className="flex gap-2">
                  <div className="flex-1 bg-zinc-900 border border-white/10 rounded flex items-center overflow-hidden">
                    <span className="px-3 py-3 text-gray-500">$</span>
                    <input
                      type="number"
                      min="1"
                      value={customTip}
                      onChange={(e) => setCustomTip(e.target.value)}
                      placeholder="0"
                      style={{ color: "white" }}
                      className="flex-1 bg-transparent py-3 text-sm focus:outline-none w-full"
                    />
                  </div>
                  <button
                    onClick={handleCustomTip}
                    disabled={submitting || !customTip}
                    className="text-white px-4 rounded font-semibold text-sm transition disabled:opacity-30"
                    style={{ background: BRAND }}
                  >
                    SEND
                  </button>
                </div>
              </div>
              {!isTipOnly && (
                <button
                  onClick={handleSkipTip}
                  disabled={submitting}
                  className="w-full py-2 text-gray-500 text-xs hover:text-gray-300 transition"
                >
                  {submitting ? "Submitting..." : "Skip tip, just send request"}
                </button>
              )}
              {error && <p className="text-xs text-red-400 text-center">{error}</p>}
            </div>
          )}

          {step === "payment" && clientSecret && (
            <Elements
              stripe={stripePromise}
              options={{
                clientSecret,
                appearance: { theme: "night", variables: { colorPrimary: BRAND } },
              }}
            >
              <CheckoutForm
                amount={tipAmount}
                djName={djName}
                onSuccess={() => setStep("success")}
                onCancel={() => setStep("tip")}
              />
            </Elements>
          )}

          {step === "success" && (
            <div className="text-center py-10">
              <div
                className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5"
                style={{ background: "rgba(0, 137, 123, 0.2)" }}
              >
                <span className="text-3xl" style={{ color: BRAND }}>✓</span>
              </div>
              <p className="text-xl font-semibold text-white mb-2">
                {isTipOnly ? "Tip sent!" : "Request sent!"}
              </p>
              <p className="text-sm text-gray-400 mb-1">
                {tipAmount > 0 ? "$" + tipAmount + " tip to " + djName : "Sent to " + djName}
              </p>
              <button
                onClick={() => { window.location.href = "/dj/" + djSlug; }}
                className="w-full mt-6 px-6 py-3 rounded font-bold tracking-wider text-white text-sm"
                style={{ background: BRAND }}
              >
                GO TO DJ PAGE →
              </button>
              <button
                onClick={onClose}
                className="w-full mt-2 py-2 text-gray-500 text-xs hover:text-gray-300 transition"
              >
                Stay here
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

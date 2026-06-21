"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "../../lib/supabase";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!);
const BRAND = "#0097A7";
const TIP_OPTIONS = [2, 5, 10, 20];

type SpotifyTrack = {
  id: string; name: string;
  artists: { name: string }[];
  album: { name: string; images: { url: string }[] };
  popularity: number;
};

function CheckoutForm({ amount, djName, onSuccess, onCancel }: { amount: number; djName: string; onSuccess: () => void; onCancel: () => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const handleSubmit = async () => {
    if (!stripe || !elements) return;
    setProcessing(true);
    const { error: se } = await elements.submit();
    if (se) { setError(se.message || "Payment failed"); setProcessing(false); return; }
    const { error: ce } = await stripe.confirmPayment({ elements, redirect: "if_required" });
    if (ce) { setError(ce.message || "Payment failed"); setProcessing(false); }
    else { onSuccess(); }
  };
  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="font-black text-white">${amount} → {djName}</p>
        <button onClick={onCancel} className="text-gray-600 hover:text-white text-xl">×</button>
      </div>
      <PaymentElement />
      {error && <p className="text-red-400 text-xs">{error}</p>}
      <button onClick={handleSubmit} disabled={processing}
        className="w-full py-4 rounded-xl font-black tracking-widest text-white text-sm transition disabled:opacity-50"
        style={{ background: BRAND }}>
        {processing ? "PROCESSING..." : "TIP $" + amount}
      </button>
    </div>
  );
}

export default function InlineRequestBar({ djId, djName, djSlug }: { djId: string; djName: string; djSlug: string }) {
  const [expanded, setExpanded] = useState(false);
  const [step, setStep] = useState<"search" | "tip" | "payment" | "success">("search");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SpotifyTrack[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedTrack, setSelectedTrack] = useState<SpotifyTrack | null>(null);
  const [tipAmount, setTipAmount] = useState(0);
  const [customTip, setCustomTip] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const justSelected = useRef(false);

  useEffect(() => {
    if (expanded && step === "search") setTimeout(() => inputRef.current?.focus(), 100);
  }, [expanded]);

  useEffect(() => {
    if (justSelected.current || query.trim().length < 2) { setResults([]); return; }
    const t = setTimeout(async () => {
      setSearching(true);
      const res = await fetch("/api/spotify/search?q=" + encodeURIComponent(query) + "&type=track");
      const data = await res.json();
      const tracks = (data?.tracks?.items || []).sort((a: SpotifyTrack, b: SpotifyTrack) => b.popularity - a.popularity);
      setResults(tracks.slice(0, 6));
      setSearching(false);
    }, 350);
    return () => clearTimeout(t);
  }, [query]);

  const handleSelect = (track: SpotifyTrack) => {
    justSelected.current = true;
    setSelectedTrack(track);
    setQuery(track.name);
    setResults([]);
    setStep("tip");
    setTimeout(() => { justSelected.current = false; }, 500);
  };

  const submitRequest = async (finalTip: number) => {
    setSubmitting(true);
    setError("");
    const { data: { user } } = await supabase.auth.getUser();
    let patronId = null;
    if (user) {
      const { data: pr } = await supabase.from("patrons").select("id").eq("id", user.id).single();
      if (pr) patronId = user.id;
    }
    const { error: ie } = await supabase.from("song_requests").insert({
      dj_id: djId, status: "pending", tip_amount: finalTip,
      song_title: selectedTrack?.name || query,
      artist: selectedTrack?.artists?.[0]?.name || null,
      patron_id: patronId,
    });
    setSubmitting(false);
    if (ie) { setError(ie.message); return false; }
    return true;
  };

  const startStripePayment = async (amount: number) => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/stripe/create-payment-intent", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ djId, amount: Math.round(amount * 100), songTitle: selectedTrack?.name || query, artist: selectedTrack?.artists?.[0]?.name || null }),
      });
      const data = await res.json();
      if (data.clientSecret) { setClientSecret(data.clientSecret); setStep("payment"); }
      else { setError(data.error || "Payment failed"); }
    } catch { setError("Could not connect to payment service"); }
    setSubmitting(false);
  };

  const handleTip = async (amount: number) => {
    setTipAmount(amount);
    const ok = await submitRequest(amount);
    if (!ok) return;
    await startStripePayment(amount);
  };

  const handleSkipTip = async () => {
    const ok = await submitRequest(0);
    if (ok) setStep("success");
  };

  const handleCustomTip = async () => {
    const amt = parseFloat(customTip);
    if (isNaN(amt) || amt < 1) { setError("Enter a valid amount ($1+)"); return; }
    setTipAmount(amt);
    const ok = await submitRequest(amt);
    if (!ok) return;
    await startStripePayment(amt);
  };

  const reset = () => {
    setExpanded(false); setStep("search"); setQuery(""); setResults([]);
    setSelectedTrack(null); setTipAmount(0); setCustomTip(""); setClientSecret("");
    setSubmitting(false); setError("");
  };

  if (!expanded) {
    return (
      <button onClick={() => setExpanded(true)}
        className="w-full font-black tracking-widest text-sm py-4 rounded-xl hover:opacity-90 transition flex items-center justify-center gap-2"
        style={{ background: BRAND, color: "white" }}>
        <span style={{ color: "black" }}>♪</span> SONG REQUEST
      </button>
    );
  }

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: "#0a0a0a", border: "1px solid rgba(0,137,123,0.3)" }}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <p className="text-xs font-black uppercase tracking-widest" style={{ color: BRAND }}>
          {step === "search" ? "♪ Song Request" : step === "tip" ? "Add a tip?" : step === "payment" ? "Payment" : "Done!"}
        </p>
        <button onClick={reset} className="text-gray-600 hover:text-white text-xl leading-none">×</button>
      </div>

      <div className="p-4 space-y-3">
        {step === "search" && (
          <>
            <div className="relative">
              <input ref={inputRef} type="text" value={query}
                onChange={e => { setQuery(e.target.value); justSelected.current = false; }}
                placeholder="♪ Song request — type a song or artist..."
                className="w-full bg-black border border-white/10 rounded-xl px-4 py-3.5 text-sm text-white focus:outline-none transition"
                style={{ borderColor: query ? "rgba(0,137,123,0.4)" : undefined }}
              />
              {searching && <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-gray-600">searching...</span>}
            </div>
            {results.length > 0 && (
              <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
                {results.map(track => (
                  <button key={track.id} onClick={() => handleSelect(track)}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition border-b border-white/5 last:border-0 text-left">
                    {track.album?.images?.[2]?.url
                      ? <img src={track.album.images[2].url} alt="" className="w-10 h-10 rounded-lg flex-shrink-0" />
                      : <div className="w-10 h-10 rounded-lg flex-shrink-0" style={{ background: "rgba(0,137,123,0.1)" }} />}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-black text-white truncate">{track.name}</p>
                      <p className="text-xs text-gray-500 truncate">{track.artists?.[0]?.name} · {track.album?.name}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {step === "tip" && selectedTrack && (
          <>
            {/* Selected song pill */}
            <div className="flex items-center gap-3 rounded-xl px-3 py-2.5" style={{ background: "rgba(0,137,123,0.08)", border: "1px solid rgba(0,137,123,0.2)" }}>
              {selectedTrack.album?.images?.[2]?.url
                ? <img src={selectedTrack.album.images[2].url} alt="" className="w-9 h-9 rounded-lg flex-shrink-0" />
                : <div className="w-9 h-9 rounded-lg flex-shrink-0" style={{ background: "rgba(0,137,123,0.2)" }} />}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-black text-white truncate">{selectedTrack.name}</p>
                <p className="text-xs truncate" style={{ color: BRAND }}>{selectedTrack.artists?.[0]?.name}</p>
              </div>
              <button onClick={() => { setStep("search"); setSelectedTrack(null); setQuery(""); }} className="text-gray-600 hover:text-white text-sm flex-shrink-0">✎</button>
            </div>

            {/* Tip chips */}
            <div className="grid grid-cols-4 gap-2">
              {TIP_OPTIONS.map(amt => (
                <button key={amt} onClick={() => handleTip(amt)} disabled={submitting}
                  className="py-3.5 rounded-xl font-black text-base transition disabled:opacity-50"
                  style={{ background: tipAmount === amt ? "rgba(0,137,123,0.25)" : "rgba(0,137,123,0.08)", border: "1px solid " + (tipAmount === amt ? BRAND : "rgba(0,137,123,0.2)"), color: "white" }}>
                  ${amt}
                </button>
              ))}
            </div>

            {/* Custom tip */}
            <div className="flex gap-2">
              <div className="flex-1 bg-black border border-white/10 rounded-xl flex items-center overflow-hidden">
                <span className="pl-4 text-gray-500 text-sm">$</span>
                <input type="number" min="1" value={customTip} onChange={e => setCustomTip(e.target.value)}
                  placeholder="custom" className="flex-1 bg-transparent px-2 py-3 text-sm text-white focus:outline-none" />
              </div>
              <button onClick={handleCustomTip} disabled={submitting || !customTip}
                className="px-4 rounded-xl font-black text-sm text-white transition disabled:opacity-30"
                style={{ background: BRAND }}>SEND</button>
            </div>

            {error && <p className="text-xs text-red-400">{error}</p>}

            <button onClick={handleSkipTip} disabled={submitting}
              className="w-full py-2 text-xs font-black tracking-widest uppercase transition"
              style={{ color: "#4B5563" }}>
              {submitting ? "Sending..." : "No tip — just send request"}
            </button>
          </>
        )}

        {step === "payment" && clientSecret && (
          <Elements stripe={stripePromise} options={{ clientSecret, appearance: { theme: "night", variables: { colorPrimary: BRAND } } }}>
            <CheckoutForm amount={tipAmount} djName={djName} onSuccess={() => setStep("success")} onCancel={() => setStep("tip")} />
          </Elements>
        )}

        {step === "success" && (
          <div className="text-center py-6 space-y-3">
            <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto" style={{ background: "rgba(0,137,123,0.15)" }}>
              <span className="text-3xl" style={{ color: BRAND }}>✓</span>
            </div>
            <p className="font-black text-white text-lg">Request sent!</p>
            <p className="text-xs text-gray-500">{tipAmount > 0 ? "$" + tipAmount + " tip sent to " + djName : "Sent to " + djName}</p>
            <button onClick={reset} className="w-full py-3 rounded-xl font-black text-xs tracking-widest uppercase text-white transition"
              style={{ background: BRAND }}>Request Another</button>
          </div>
        )}
      </div>
    </div>
  );
}

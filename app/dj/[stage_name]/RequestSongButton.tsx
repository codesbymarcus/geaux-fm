"use client";
import React, { useState, useEffect, useRef } from "react";
import { supabase } from "../../lib/supabase";
import { loadStripe } from "@stripe/stripe-js";
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || "pk_test_51TfS70RwWJNCIG1xdXytjicYqJArCrMUNBWI0L1YMjF8VzxuAqUxBzz5pyBgXT32yI2UqctPuoYRbVR3A1AweaYi00G6fUswkF");
const BRAND = "#0097A7";
const TIP_OPTIONS = [2, 5, 10, 20];

type SpotifyTrack = {
  id: string; name: string;
  artists: { name: string }[];
  album: { name: string; images: { url: string }[] };
  popularity: number;
};


function SlideUpSheet({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  const [visible, setVisible] = React.useState(false);
  React.useEffect(() => { requestAnimationFrame(() => setVisible(true)); }, []);
  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed", inset: 0, zIndex: 60,
        background: visible ? "rgba(0,0,0,0.6)" : "rgba(0,0,0,0)",
        transition: "background 0.4s ease",
        display: "flex", alignItems: "flex-end", justifyContent: "center"
      }}>
      <div
        onClick={e => e.stopPropagation()}
        className="tmd-payment-sheet"
        style={{
          width: "100%", maxWidth: "448px",
          background: "rgba(255,255,255,0.95)",
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
          borderRadius: "24px 24px 0 0",
          borderTop: "1px solid rgba(0,0,0,0.08)",
          transform: visible ? "translateY(0)" : "translateY(100%)",
          transition: "transform 0.5s cubic-bezier(0.32, 0.72, 0, 1)",
          height: "60vh",
          overflowY: "scroll",
        }}>
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", padding: "12px 16px 8px", position: "sticky", top: 0, zIndex: 10, background: "rgba(255,255,255,0.95)", backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)" }}>
          <div style={{ width: "40px", height: "4px", borderRadius: "2px", background: "rgba(0,0,0,0.15)" }} />
          <button onClick={onClose} style={{ position: "absolute", right: "16px", top: "50%", transform: "translateY(-50%)", background: "rgba(0,0,0,0.08)", border: "none", borderRadius: "50%", width: "28px", height: "28px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", fontSize: "16px", color: "rgba(0,0,0,0.5)" }}>×</button>
        </div>
        <div style={{ position: "relative" }}>
          {children}
          <div style={{ position: "sticky", bottom: 0, height: "40px", background: "linear-gradient(to top, rgba(255,255,255,0.95), transparent)", pointerEvents: "none" }} />
        </div>
      </div>
    </div>
  );
}

export default function RequestSongButton({ djId, djName, djSlug }: { djId: string; djName: string; djSlug: string }) {
  if (typeof document !== "undefined" && !document.getElementById("tmdpulse-keyframes")) {
    const s = document.createElement("style");
    s.id = "tmdpulse-keyframes";
    s.innerHTML = "@keyframes tmdpulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.55; } } @keyframes tmdslideUp { from { transform: translateY(100%); } to { transform: translateY(0); } } @keyframes tmdfadeIn { from { background: rgba(0,0,0,0); } to { background: rgba(0,0,0,0.6); } } .tmd-payment-sheet::-webkit-scrollbar { width: 4px; } .tmd-payment-sheet::-webkit-scrollbar-track { background: transparent; } .tmd-payment-sheet::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.2); border-radius: 2px; }";
    document.head.appendChild(s);
  }
  const [step, setStep] = useState<"search" | "tip" | "payment" | "success">("search");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SpotifyTrack[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedTrack, setSelectedTrack] = useState<SpotifyTrack | null>(null);
  const [tipAmount, setTipAmount] = useState(-1);
  const [customTip, setCustomTip] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [patronName, setPatronName] = useState("");
  const [message, setMessage] = useState("");
  const [skippedTip, setSkippedTip] = useState(false);
  const [editingSong, setEditingSong] = useState(false);
  const justSelected = useRef(false);
  const animationStopped = useRef(false);

  const [typedPlaceholder, setTypedPlaceholder] = useState("");

  useEffect(() => {
    const full = "type a song or artist...";
    const words = full.split(" ");
    let wordIndex = 0;
    let charIndex = 0;
    let cycles = 0;
    let timeout: ReturnType<typeof setTimeout>;
    const tick = () => {
      if (animationStopped.current) return;
      const currentWord = words[wordIndex];
      charIndex++;
      const built = words.slice(0, wordIndex).join(" ") + (wordIndex > 0 ? " " : "") + currentWord.slice(0, charIndex);
      setTypedPlaceholder(built);
      if (charIndex < currentWord.length) {
        timeout = setTimeout(tick, 80);
      } else if (wordIndex < words.length - 1) {
        wordIndex++;
        charIndex = 0;
        timeout = setTimeout(tick, 80);
      } else {
        cycles++;
        if (cycles < 3) {
          timeout = setTimeout(() => {
            wordIndex = 0; charIndex = 0;
            setTypedPlaceholder("");
            timeout = setTimeout(tick, 400);
          }, 5000);
        }
      }
    };
    timeout = setTimeout(tick, 800);
    return () => clearTimeout(timeout);
  }, []);

  useEffect(() => {
    if (justSelected.current || query.trim().length < 1) { setResults([]); return; }
    const t = setTimeout(async () => {
      setSearching(true);
      const res = await fetch("/api/spotify/search?q=" + encodeURIComponent(query) + "&type=track");
      const data = await res.json();
      const tracks = (data?.tracks?.items || []).sort((a: SpotifyTrack, b: SpotifyTrack) => b.popularity - a.popularity);
      setResults(tracks);
      setSearching(false);
    }, 100);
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
      comment: [patronName.trim() ? "From: " + patronName.trim() : "", message.trim()].filter(Boolean).join(" — ") || null,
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
      if (data.clientSecret) { setSubmitting(false); setClientSecret(data.clientSecret); setStep("payment"); return; }
      else { setError(data.error || "Payment failed"); }
    } catch { setError("Could not connect to payment service"); }
    setSubmitting(false);
  };

  const handleTip = async (amount: number) => {
    setTipAmount(amount);
    // Don't insert to DB yet — webhook will do it after payment confirms
    await startStripePayment(amount);
    return;
    const ok = await submitRequest(amount);
    if (!ok) return;
    await startStripePayment(amount);
  };

  const handleCustomTip = async () => {
    const amt = parseFloat(customTip);
    if (isNaN(amt) || amt < 1) { setError("Enter a valid amount ($1+)"); return; }
    setTipAmount(amt);
    // Don't insert to DB yet — webhook will do it after payment confirms
    await startStripePayment(amt);
    return;
    const ok = await submitRequest(amt);
    if (!ok) return;
    await startStripePayment(amt);
  };

  const handleSkipTip = async () => {
    const ok = await submitRequest(0);
    if (ok) setStep("success");
  };

  const reset = () => {
    setStep("search"); setQuery(""); setResults([]); setSelectedTrack(null);
    setTipAmount(0); setCustomTip(""); setClientSecret(""); setSubmitting(false); setError("");
    setPatronName(""); setMessage(""); setSkippedTip(false); setTipAmount(-1); setEditingSong(false);
  };

  return (
    <div>
      {/* Search step */}
      {step === "search" && (
        <div style={{ position: "relative" }}>
          <div className="relative flex items-center">
            <span className="absolute left-4 text-base select-none pointer-events-none" style={{ color: "black" }}>♪</span>
            <input
              type="text"
              value={query}
              onChange={e => { setQuery(e.target.value); justSelected.current = false; }}
              onFocus={() => { animationStopped.current = true; setTypedPlaceholder(""); }}
              placeholder={typedPlaceholder || "type a song or artist..."}
              className="w-full rounded-xl font-black tracking-wide text-sm focus:outline-none transition"
              style={{ background: BRAND, border: "2px solid rgba(255,255,255,0.25)", padding: "11px 40px 11px 40px", height: "44px", color: "white", caretColor: "white" }} data-placeholder-white="true"
            />

            {searching
              ? <span className="absolute right-4 text-xs text-gray-600">...</span>
              : null
            }
          </div>
          {results.length > 0 && (
            <div className="rounded-xl overflow-hidden mt-2" style={{ border: "1px solid rgba(255,255,255,0.08)", background: "#0a0a0a", maxHeight: "260px", overflowY: "auto", position: "absolute", left: 0, right: 0, zIndex: 50 }}>
              {results.map(track => (
                <button key={track.id} onClick={() => handleSelect(track)}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition border-b border-white/5 last:border-0 text-left">
                  {track.album?.images?.[2]?.url
                    ? <img src={track.album.images[2].url} alt="" className="w-10 h-10 rounded-lg flex-shrink-0" />
                    : <div className="w-10 h-10 rounded-lg flex-shrink-0" style={{ background: "rgba(0,151,167,0.1)" }} />}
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

      {/* Tip step — bottom-sheet modal */}
      {step === "tip" && selectedTrack && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm" onClick={() => { if (step === "tip") reset(); }}>
          <div onClick={e => e.stopPropagation()} className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl overflow-hidden" style={{ background: "#0a0a0a", border: "1px solid rgba(0,151,167,0.3)", maxHeight: "92vh", overflowY: "auto" }}>
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
            <p className="text-xs font-black uppercase tracking-widest" style={{ color: BRAND }}>♪ Song Request</p>
            <button onClick={reset} className="w-7 h-7 rounded-full flex items-center justify-center transition hover:bg-white/10" style={{ color: "#6B7280" }}>✕</button>
          </div>
        <div className="p-4 space-y-3">
          {editingSong ? (
            <div style={{ position: "relative" }}>
              <div className="relative flex items-center">
                <span className="absolute left-4 text-base pointer-events-none" style={{ color: "black" }}>♪</span>
                <input type="text" value={query} autoFocus
                  onChange={e => { setQuery(e.target.value); justSelected.current = false; }}
                  placeholder="Type a song or artist..."
                  className="w-full rounded-xl focus:outline-none font-black tracking-wide text-sm"
                  style={{ background: BRAND, border: "2px solid rgba(255,255,255,0.25)", padding: "14px 16px 14px 40px", color: "white", WebkitTextFillColor: "white", caretColor: "white" }} />
              </div>
              {results.length > 0 && (
                <div className="rounded-xl overflow-hidden mt-2" style={{ border: "1px solid rgba(255,255,255,0.08)", background: "#0a0a0a", maxHeight: "260px", overflowY: "auto" }}>
                  {results.map(track => (
                    <button key={track.id} onClick={() => { handleSelect(track); setEditingSong(false); }}
                      className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition border-b border-white/5 last:border-0 text-left">
                      {track.album?.images?.[2]?.url
                        ? <img src={track.album.images[2].url} alt="" className="w-10 h-10 rounded-lg flex-shrink-0" />
                        : <div className="w-10 h-10 rounded-lg flex-shrink-0" style={{ background: "rgba(0,151,167,0.1)" }} />}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-black text-white truncate">{track.name}</p>
                        <p className="text-xs text-gray-500 truncate">{track.artists?.[0]?.name} · {track.album?.name}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-xl px-3 py-2.5" style={{ background: "rgba(0,151,167,0.08)", border: "1px solid rgba(0,151,167,0.2)", minWidth: 0 }}>
              {selectedTrack.album?.images?.[2]?.url
                ? <img src={selectedTrack.album.images[2].url} alt="" className="w-9 h-9 rounded-lg flex-shrink-0" />
                : <div className="w-9 h-9 rounded-lg flex-shrink-0" style={{ background: "rgba(0,151,167,0.2)" }} />}
              <div style={{ flex: 1, minWidth: 0, overflow: "hidden" }}>
                <p style={{ fontSize: "13px", fontWeight: 900, color: "white", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{selectedTrack.name}</p>
                <p style={{ fontSize: "11px", color: BRAND, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{selectedTrack.artists?.[0]?.name}</p>
              </div>
              <button onClick={() => { setQuery(""); setResults([]); setEditingSong(true); }} className="flex-shrink-0" style={{ color: "#6B7280", fontSize: "13px", padding: "0 2px" }}>✎</button>
            </div>
          )}
          <div className="space-y-2">
            <input type="text" value={patronName} onChange={e => setPatronName(e.target.value)}
              placeholder="Your name (optional)"
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition"
              style={{ WebkitBoxShadow: "0 0 0px 1000px #000 inset", WebkitTextFillColor: "white" }} />
            <input type="text" value={message} onChange={e => setMessage(e.target.value)}
              placeholder="Shoutout or message (optional)"
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition"
              style={{ WebkitBoxShadow: "0 0 0px 1000px #000 inset", WebkitTextFillColor: "white" }} />
          </div>
          <p className="text-xs uppercase tracking-widest text-center" style={{ color: "#4B5563" }}>Add a tip?</p>
          <div className="grid grid-cols-4 gap-2">
            {TIP_OPTIONS.map(amt => (
              <button key={amt} onClick={() => { setTipAmount(amt); setSkippedTip(false); }} disabled={submitting}
                className="py-3.5 rounded-xl font-black text-base transition disabled:opacity-50"
                style={{ background: tipAmount === amt ? BRAND : "rgba(0,151,167,0.08)", border: "1px solid " + (tipAmount === amt ? BRAND : "rgba(0,151,167,0.2)"), color: "white", transform: tipAmount === amt ? "scale(1.05)" : "scale(1)" }}>
                ${amt}
              </button>
            ))}
          </div>
          <div className="bg-black border border-white/10 rounded-xl flex items-center overflow-hidden">
              <span className="pl-4 text-gray-500 text-sm">$</span>
              <input type="number" min="1" value={customTip} onFocus={() => { setTipAmount(-1); setSkippedTip(false); }} onChange={e => { setCustomTip(e.target.value); setTipAmount(-1); setSkippedTip(false); }}
                placeholder="custom amount" className="flex-1 bg-transparent px-2 py-3 text-sm text-white focus:outline-none" />
          </div>
          {error && <p className="text-xs text-red-400">{error}</p>}
          <div className="flex gap-2">
            <button onClick={() => { setSkippedTip(true); setTipAmount(-1); }} disabled={submitting}
              className="flex-1 py-2.5 rounded-xl font-black text-xs tracking-widest uppercase transition"
              style={{ background: skippedTip ? "rgba(0,151,167,0.15)" : "rgba(255,255,255,0.04)", border: "1px solid " + (skippedTip ? BRAND : "rgba(255,255,255,0.06)"), color: skippedTip ? BRAND : "#4B5563" }}>
              Skip Tip
            </button>
            <button onClick={async () => {
                if (skippedTip) { await handleSkipTip(); }
                else if (customTip && parseFloat(customTip) >= 1) { await handleCustomTip(); }
                else if (tipAmount > 0) { await handleTip(tipAmount); }
              }}
              disabled={submitting || (!skippedTip && tipAmount < 0 && !(customTip && parseFloat(customTip) >= 1))}
              className="flex-1 py-2.5 rounded-xl font-black text-xs tracking-widest uppercase transition disabled:opacity-30"
              style={{ background: (skippedTip || tipAmount > 0 || (customTip && parseFloat(customTip) >= 1)) ? BRAND : "rgba(0,151,167,0.1)", border: "1px solid " + ((skippedTip || tipAmount > 0 || (customTip && parseFloat(customTip) >= 1)) ? BRAND : "rgba(0,151,167,0.2)"), color: "white", boxShadow: (skippedTip || tipAmount > 0 || (customTip && parseFloat(customTip) >= 1)) && !submitting ? "0 0 20px rgba(0,151,167,0.5)" : "none", animation: (skippedTip || tipAmount > 0 || (customTip && parseFloat(customTip) >= 1)) && !submitting ? "tmdpulse 1s ease-in-out infinite" : "none" }}>
              {submitting ? "Sending..." : "♪ Submit"}
            </button>
          </div>
        </div>
        </div>
        </div>
      )}

      {/* Payment step */}
      {step === "payment" && clientSecret && (
        <SlideUpSheet onClose={() => setStep("tip")}>
          <EmbeddedCheckoutProvider stripe={stripePromise} options={{ clientSecret }}>
            <EmbeddedCheckout />
          </EmbeddedCheckoutProvider>
        </SlideUpSheet>
      )}

      {/* Success step */}
      {step === "success" && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm" onClick={reset}>
          <div onClick={e => e.stopPropagation()} className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl text-center space-y-3 py-8 px-4" style={{ background: "#0a0a0a", border: "1px solid rgba(0,151,167,0.3)" }}>
          <div className="w-14 h-14 rounded-full flex items-center justify-center mx-auto" style={{ background: "rgba(0,151,167,0.15)" }}>
            <span className="text-2xl" style={{ color: BRAND }}>✓</span>
          </div>
          <p className="font-black text-white">Request sent!</p>
          <p className="text-xs text-gray-500">{tipAmount > 0 ? "$" + tipAmount + " tip sent to " + djName : "Sent to " + djName}</p>
          <div className="space-y-2 w-full">
            <button onClick={reset} className="w-full py-3 rounded-xl font-black text-xs tracking-widest uppercase text-white transition"
              style={{ background: BRAND }}>♪ Request Another</button>
            <button onClick={() => { reset(); }} className="w-full py-3 rounded-xl font-black text-xs tracking-widest uppercase transition"
              style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "white" }}>
              Stay on {djName}&apos;s Profile
            </button>
            <button onClick={() => { window.location.href = "/patron-dashboard"; }} className="w-full py-2 font-black text-xs tracking-widest uppercase transition"
              style={{ color: "#4B5563" }}>
              Go to My Portal
            </button>
          </div>
        </div>
        </div>
      )}
    </div>
  );
}

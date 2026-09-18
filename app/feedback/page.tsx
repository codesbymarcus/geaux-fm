"use client";

import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";

const BRAND = "#0097A7";

export default function FeedbackPage() {
  const [type, setType] = useState<"feature" | "bug" | "general">("feature");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadEmail() {
      const { data: { user } } = await supabase.auth.getUser();
      if (user?.email) setEmail(user.email);
    }
    loadEmail();
  }, []);

  async function handleSubmit() {
    if (!message.trim()) { setError("Please enter your feedback"); return; }
    setSending(true);
    setError("");

    const { error: insertErr } = await supabase.from("feedback").insert({
      type,
      message: message.trim(),
      email: email.trim() || null,
    });

    if (insertErr) {
      setError(insertErr.message);
      setSending(false);
      return;
    }

    setSent(true);
    setSending(false);
  }

  if (sent) return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center px-6">
      <div className="w-full max-w-sm text-center">
        <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6" style={{ background: "rgba(0,151,167,0.15)" }}>
          <span className="text-3xl" style={{ color: BRAND }}>✓</span>
        </div>
        <h1 className="text-2xl font-black mb-3">Thanks for the feedback!</h1>
        <p className="text-sm text-gray-500 mb-8">We read every submission. Your input helps make Geaux better for everyone.</p>
        <div className="space-y-3">
          <button onClick={() => { setSent(false); setMessage(""); setType("feature"); }} className="w-full py-3 rounded-xl font-black text-xs tracking-widest uppercase text-white transition" style={{ background: BRAND }}>
            Submit Another
          </button>
          <a href="/" className="block w-full py-3 rounded-xl font-black text-xs tracking-widest uppercase transition text-center" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "#9CA3AF" }}>
            Back to Home
          </a>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center px-6" style={{ fontFamily: "Space Grotesk, sans-serif" }}>
      <div className="w-full max-w-sm">
        <div className="mb-6">
          <a href="/" className="text-xs font-bold text-gray-600 hover:text-white transition">← Back to home</a>
        </div>

        <div className="text-center mb-10">
          <a href="/" className="text-xs font-black tracking-[0.3em] uppercase text-white">GEAUX</a>
          <h1 className="text-3xl font-black uppercase tracking-tight mt-6 mb-2">
            Share Your <span style={{ color: BRAND }}>Feedback</span>
          </h1>
          <p className="text-sm text-gray-600">Help us make Geaux better for DJs and patrons</p>
        </div>

        <div className="space-y-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">What type of feedback?</p>
            <div className="flex gap-2">
              {(["feature", "bug", "general"] as const).map(t => (
                <button key={t} onClick={() => setType(t)}
                  className="flex-1 py-2.5 rounded-xl text-xs font-black tracking-wider uppercase transition"
                  style={{
                    background: type === t ? BRAND : "rgba(255,255,255,0.04)",
                    border: "1px solid " + (type === t ? BRAND : "rgba(255,255,255,0.08)"),
                    color: type === t ? "white" : "#6B7280"
                  }}>
                  {t === "feature" ? "Feature" : t === "bug" ? "Bug" : "General"}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">
              {type === "feature" ? "Describe the feature you'd like to see" : type === "bug" ? "What went wrong?" : "What's on your mind?"}
            </p>
            <textarea value={message} onChange={e => setMessage(e.target.value)} rows={5} maxLength={1000}
              placeholder={type === "feature" ? "I wish Geaux could..." : type === "bug" ? "When I tried to... it..." : "I think Geaux should..."}
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition resize-none" />
            <p className="text-right text-xs text-gray-700 mt-1">{message.length}/1000</p>
          </div>

          <div>
            <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Email <span className="text-gray-700">(optional, if you want a reply)</span></p>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
          </div>

          {error && (
            <div className="rounded-xl px-4 py-3 text-sm text-red-400" style={{ background: "rgba(248,113,113,0.1)", border: "1px solid rgba(248,113,113,0.2)" }}>
              {error}
            </div>
          )}

          <button onClick={handleSubmit} disabled={sending}
            className="w-full py-4 rounded-xl font-black tracking-widest text-sm text-white transition disabled:opacity-50"
            style={{ background: BRAND }}>
            {sending ? "SENDING..." : "SUBMIT FEEDBACK"}
          </button>
        </div>
      </div>
    </div>
  );
}

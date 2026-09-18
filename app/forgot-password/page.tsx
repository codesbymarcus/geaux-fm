"use client";

import { useState } from "react";
import { supabase } from "../lib/supabase";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) { setError("Enter your email"); return; }
    setLoading(true);
    setError("");

    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + "/reset-password",
    });

    if (resetError) { setError(resetError.message); setLoading(false); return; }
    setSent(true);
    setLoading(false);
  }

  if (sent) return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center px-6">
      <div className="w-full max-w-sm text-center">
        <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6" style={{ background: "rgba(0,151,167,0.15)" }}>
          <span className="text-3xl">✉️</span>
        </div>
        <h1 className="text-2xl font-black mb-3">Check your email</h1>
        <p className="text-sm text-gray-500 mb-6">We sent a password reset link to <span className="text-white font-bold">{email}</span></p>
        <a href="/signin" className="text-xs font-bold" style={{ color: "#0097A7" }}>Back to sign in</a>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <div className="mb-6">
          <a href="/signin" className="text-xs font-bold text-gray-600 hover:text-white transition">← Back to sign in</a>
        </div>

        <div className="text-center mb-12">
          <a href="/" className="text-xs font-black tracking-[0.3em] uppercase text-white">GEAUX</a>
          <h1 className="text-3xl font-black uppercase tracking-tight mt-6 mb-2">
            Reset <span style={{ color: "#0097A7" }}>Password</span>
          </h1>
          <p className="text-sm text-gray-600">Enter your email and we'll send you a reset link</p>
        </div>

        <div className="space-y-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Email</p>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
          </div>

          {error && (
            <div className="rounded-xl px-4 py-3 text-sm text-red-400" style={{ background: "rgba(248,113,113,0.1)", border: "1px solid rgba(248,113,113,0.2)" }}>
              {error}
            </div>
          )}

          <button onClick={handleReset} disabled={loading}
            className="w-full py-4 rounded-xl font-black tracking-widest text-sm text-white transition disabled:opacity-50"
            style={{ background: "#0097A7" }}>
            {loading ? "SENDING..." : "SEND RESET LINK"}
          </button>
        </div>
      </div>
    </div>
  );
}

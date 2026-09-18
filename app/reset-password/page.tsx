"use client";

import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setReady(true);
      }
    });
  }, []);

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 6) { setError("Password must be at least 6 characters"); return; }
    if (password !== confirm) { setError("Passwords don't match"); return; }
    setLoading(true);
    setError("");

    const { error: updateError } = await supabase.auth.updateUser({ password });

    if (updateError) { setError(updateError.message); setLoading(false); return; }
    setSuccess(true);
    setLoading(false);
  }

  if (success) return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center px-6">
      <div className="w-full max-w-sm text-center">
        <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6" style={{ background: "rgba(0,151,167,0.15)" }}>
          <span className="text-3xl" style={{ color: "#0097A7" }}>✓</span>
        </div>
        <h1 className="text-2xl font-black mb-3">Password Updated</h1>
        <p className="text-sm text-gray-500 mb-6">Your password has been changed</p>
        <a href="/signin" className="inline-block px-8 py-3 rounded-xl font-black text-sm text-white transition" style={{ background: "#0097A7" }}>
          SIGN IN
        </a>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <div className="text-center mb-12">
          <a href="/" className="text-xs font-black tracking-[0.3em] uppercase text-white">GEAUX</a>
          <h1 className="text-3xl font-black uppercase tracking-tight mt-6 mb-2">
            New <span style={{ color: "#0097A7" }}>Password</span>
          </h1>
          <p className="text-sm text-gray-600">Enter your new password below</p>
        </div>

        {!ready ? (
          <div className="text-center">
            <div className="w-10 h-10 rounded-full border-2 border-t-transparent animate-spin mx-auto mb-4" style={{ borderColor: "#0097A7", borderTopColor: "transparent" }} />
            <p className="text-sm text-gray-500">Verifying reset link...</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">New Password</p>
              <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
            </div>
            <div>
              <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Confirm Password</p>
              <input type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)}
                placeholder="Confirm your password"
                className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
            </div>

            {error && (
              <div className="rounded-xl px-4 py-3 text-sm text-red-400" style={{ background: "rgba(248,113,113,0.1)", border: "1px solid rgba(248,113,113,0.2)" }}>
                {error}
              </div>
            )}

            <button onClick={handleUpdate} disabled={loading}
              className="w-full py-4 rounded-xl font-black tracking-widest text-sm text-white transition disabled:opacity-50"
              style={{ background: "#0097A7" }}>
              {loading ? "UPDATING..." : "UPDATE PASSWORD"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

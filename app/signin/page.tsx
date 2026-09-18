"use client";

import { useState } from "react";
import { supabase } from "../lib/supabase";

export default function SigninPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  // Check for confirmed param on mount
  if (typeof window !== "undefined" && !confirmed) {
    const params = new URLSearchParams(window.location.search);
    if (params.get("confirmed") === "true") {
      setConfirmed(true);
      window.history.replaceState({}, "", "/signin");
    }
  }

  async function handleSignin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const controller = new AbortController();
    const timeout = setTimeout(() => { setError("Login timed out. Please try again."); setLoading(false); }, 10000);
    const { data, error: signinError } = await supabase.auth.signInWithPassword({ email, password });
    clearTimeout(timeout);

    if (signinError) { setError(signinError.message); setLoading(false); return; }

    if (data.user) {
      const { data: djData } = await supabase.from("djs").select("id").eq("id", data.user.id).single();
      if (djData) { window.location.href = "/dashboard"; return; }
      const { data: patronData } = await supabase.from("patrons").select("id").eq("id", data.user.id).single();
      if (patronData) { window.location.href = "/patron-home"; return; }

      // Profile row missing (signup insert failed before email confirmation)
      // Recover using metadata stored during signup
      const meta = data.user.user_metadata || {};
      const role = meta.role || "patron";
      const name = meta.display_name || "User";
      if (role === "dj") {
        await supabase.from("djs").insert({ id: data.user.id, stage_name: name });
        window.location.href = "/dashboard"; return;
      } else {
        await supabase.from("patrons").insert({ id: data.user.id, display_name: name });
        window.location.href = "/patron-home"; return;
      }
    } else {
      setError("Sign in failed. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <div className="mb-6">
          <a href="/" className="text-xs font-bold text-gray-600 hover:text-white transition">← Back to home</a>
        </div>

        {/* Logo */}
        <div className="text-center mb-12">
          <a href="/" className="text-xs font-black tracking-[0.3em] uppercase text-white">GEAUX</a>
          <h1 className="text-4xl font-black uppercase tracking-tight mt-6 mb-2">
            Welcome <span style={{ color: "#0097A7" }}>Back.</span>
          </h1>
          <p className="text-sm text-gray-600">Sign in to your account</p>
        </div>

        <div className="space-y-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Email</p>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
          </div>
          <div>
            <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Password</p>
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password"
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
          </div>

          {confirmed && (
            <div className="rounded-xl px-4 py-3 text-sm" style={{ color: "#0097A7", background: "rgba(0,151,167,0.1)", border: "1px solid rgba(0,151,167,0.2)" }}>
              Email confirmed! Sign in to continue.
            </div>
          )}

          {error && (
            <div className="rounded-xl px-4 py-3 text-sm text-red-400" style={{ background: "rgba(248,113,113,0.1)", border: "1px solid rgba(248,113,113,0.2)" }}>
              {error}
            </div>
          )}

          <button onClick={handleSignin} disabled={loading}
            className="w-full py-4 rounded-xl font-black tracking-widest text-sm text-white transition disabled:opacity-50 mt-2"
            style={{ background: "#0097A7" }}>
            {loading ? "SIGNING IN..." : "SIGN IN →"}
          </button>
        </div>

        <p className="text-center text-xs mt-6">
          <a href="/forgot-password" className="text-gray-500 hover:text-white transition">Forgot password?</a>
        </p>

        <p className="text-center text-xs text-gray-600 mt-4">
          Don&apos;t have an account?{" "}
          <a href="/signup" className="text-white hover:underline font-bold">Create one</a>
        </p>

        {/* For DJs shortcut */}
        <div className="mt-6 text-center">
          <p className="text-xs text-gray-700">Are you a DJ?{" "}
            <a href="/signup" className="font-bold" style={{ color: "#0097A7" }}>Join as a DJ →</a>
          </p>
        </div>
      </div>
    </div>
  );
}

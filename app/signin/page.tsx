"use client";

import { useState } from "react";
import { supabase } from "../lib/supabase";

export default function SigninPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSignin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const { data, error: signinError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (signinError) {
      setError(signinError.message);
      setLoading(false);
      return;
    }

    if (data.user) {
      const { data: djData } = await supabase
        .from("djs")
        .select("id")
        .eq("id", data.user.id)
        .single();

      if (djData) {
        window.location.href = "/dashboard";
      } else {
        window.location.href = "/patron-dashboard";
      }
    } else {
      setError("Sign in failed. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center px-6">
      <div className="w-full max-w-md">
        <div className="text-center mb-12">
          <p className="text-xs uppercase tracking-widest text-gray-500 mb-4">
            Welcome back to
          </p>
          <h1 className="text-4xl font-light tracking-tight">
            That&apos;s My <span className="font-black italic">DJ.</span>
          </h1>
        </div>

        <form onSubmit={handleSignin} className="space-y-4">
          <div>
            <label className="text-xs uppercase tracking-widest text-gray-500 block mb-2">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full bg-zinc-900 border border-zinc-800 px-4 py-3 rounded text-white focus:outline-none focus:border-white transition"
            />
          </div>

          <div>
            <label className="text-xs uppercase tracking-widest text-gray-500 block mb-2">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password"
              className="w-full bg-zinc-900 border border-zinc-800 px-4 py-3 rounded text-white focus:outline-none focus:border-white transition"
            />
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm px-4 py-3 rounded">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-white text-black font-bold tracking-wider text-sm py-4 rounded hover:bg-gray-200 transition disabled:opacity-50"
          >
            {loading ? "SIGNING IN..." : "SIGN IN →"}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-8">
          Don&apos;t have an account?{" "}
          <a href="/signup" className="text-white hover:underline">
            Create one
          </a>
        </p>
      </div>
    </div>
  );
}

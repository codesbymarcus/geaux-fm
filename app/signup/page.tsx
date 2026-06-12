"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<"dj" | "patron">("patron");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const { data, error: signupError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          display_name: displayName,
          role: role,
        },
      },
    });

    if (signupError) {
      setError(signupError.message);
      setLoading(false);
      return;
    }

    if (data.user) {
      // If they chose DJ, create the dj row
      if (role === "dj") {
        await supabase.from("djs").insert({
          id: data.user.id,
          stage_name: displayName,
        });
      } else {
        // Otherwise create the patron row
        await supabase.from("patrons").insert({
          id: data.user.id,
        });
      }

      if (role === "dj") {
        router.push("/dashboard");
      } else {
        router.push("/patron-dashboard");
      }
    }

    setLoading(false);
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center px-6">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-12">
          <p className="text-xs uppercase tracking-widest text-gray-500 mb-4">
            Welcome to
          </p>
          <h1 className="text-4xl font-light tracking-tight">
            That&apos;s My <span className="font-black italic">DJ.</span>
          </h1>
        </div>

        {/* Role Toggle */}
        <div className="flex gap-2 mb-8 p-1 bg-zinc-900 rounded-md">
          <button
            type="button"
            onClick={() => setRole("patron")}
            className={`flex-1 py-3 text-sm font-bold tracking-wider transition rounded ${
              role === "patron"
                ? "bg-white text-black"
                : "text-gray-400 hover:text-white"
            }`}
          >
            I&apos;M A PATRON
          </button>
          <button
            type="button"
            onClick={() => setRole("dj")}
            className={`flex-1 py-3 text-sm font-bold tracking-wider transition rounded ${
              role === "dj"
                ? "bg-white text-black"
                : "text-gray-400 hover:text-white"
            }`}
          >
            I&apos;M A DJ
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSignup} className="space-y-4">
          <div>
            <label className="text-xs uppercase tracking-widest text-gray-500 block mb-2">
              {role === "dj" ? "Stage Name" : "Display Name"}
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={role === "dj" ? "DJ Marcus" : "Sarah"}
              className="w-full bg-zinc-900 border border-zinc-800 px-4 py-3 rounded text-white focus:outline-none focus:border-white transition"
            />
          </div>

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
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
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
            {loading ? "CREATING ACCOUNT..." : "CREATE ACCOUNT →"}
          </button>
        </form>

        {/* Sign-in link */}
        <p className="text-center text-sm text-gray-500 mt-8">
          Already have an account?{" "}
          <a href="/signin" className="text-white hover:underline">
            Sign in
          </a>
        </p>
      </div>
    </div>
  );
}
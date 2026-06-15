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
      options: { data: { display_name: displayName, role } },
    });

    if (signupError) { setError(signupError.message); setLoading(false); return; }

    if (data.user) {
      if (role === "dj") {
        await supabase.from("djs").insert({ id: data.user.id, stage_name: displayName });
        router.push("/dashboard");
      } else {
        await supabase.from("patrons").insert({ id: data.user.id, display_name: displayName });
        router.push("/patron-dashboard");
      }
    }
    setLoading(false);
  }

  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <div className="mb-6">
          <a href="/" className="text-xs font-bold text-gray-600 hover:text-white transition">← Back to home</a>
        </div>

        {/* Logo */}
        <div className="text-center mb-12">
          <a href="/" className="text-xs font-black tracking-[0.3em] uppercase text-white">T·M·D</a>
          <h1 className="text-4xl font-black uppercase tracking-tight mt-6 mb-2">
            Join <span style={{ color: "#00897B" }}>TMD.</span>
          </h1>
          <p className="text-sm text-gray-600">Create your account</p>
        </div>

        {/* Role Toggle */}
        <div className="flex gap-2 mb-8 p-1 rounded-xl" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
          <button type="button" onClick={() => setRole("patron")}
            className="flex-1 py-3 text-xs font-black tracking-widest uppercase rounded-lg transition"
            style={{ background: role === "patron" ? "white" : "transparent", color: role === "patron" ? "black" : "#6B7280" }}>
            I&apos;m a Patron
          </button>
          <button type="button" onClick={() => setRole("dj")}
            className="flex-1 py-3 text-xs font-black tracking-widest uppercase rounded-lg transition"
            style={{ background: role === "dj" ? "#00897B" : "transparent", color: role === "dj" ? "white" : "#6B7280" }}>
            I&apos;m a DJ
          </button>
        </div>

        {/* Context card */}
        <div className="rounded-2xl p-4 mb-6" style={{ background: role === "dj" ? "rgba(0,137,123,0.08)" : "rgba(255,255,255,0.03)", border: "1px solid " + (role === "dj" ? "rgba(0,137,123,0.25)" : "rgba(255,255,255,0.06)") }}>
          {role === "dj" ? (
            <p className="text-xs text-gray-400">Accept tips and song requests from your crowd. Get paid directly to your bank.</p>
          ) : (
            <p className="text-xs text-gray-400">Request songs and tip your favorite DJs. Track your requests and build your history.</p>
          )}
        </div>

        {/* Form */}
        <div className="space-y-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">{role === "dj" ? "Stage Name" : "Display Name"}</p>
            <input type="text" required value={displayName} onChange={(e) => setDisplayName(e.target.value)}
              placeholder={role === "dj" ? "DJ Marcus X" : "Your name"}
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
          </div>
          <div>
            <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Email</p>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
          </div>
          <div>
            <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Password</p>
            <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
          </div>

          {error && (
            <div className="rounded-xl px-4 py-3 text-sm text-red-400" style={{ background: "rgba(248,113,113,0.1)", border: "1px solid rgba(248,113,113,0.2)" }}>
              {error}
            </div>
          )}

          <button onClick={handleSignup} disabled={loading}
            className="w-full py-4 rounded-xl font-black tracking-widest text-sm text-white transition disabled:opacity-50 mt-2"
            style={{ background: role === "dj" ? "#00897B" : "white", color: role === "dj" ? "white" : "black" }}>
            {loading ? "CREATING ACCOUNT..." : "CREATE ACCOUNT →"}
          </button>
        </div>

        <p className="text-center text-xs text-gray-600 mt-8">
          Already have an account?{" "}
          <a href="/signin" className="text-white hover:underline font-bold">Sign in</a>
        </p>
      </div>
    </div>
  );
}

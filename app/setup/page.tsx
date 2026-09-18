"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";

const BRAND = "#0097A7";
const GENRE_OPTIONS = ["Hip-Hop", "R&B", "House", "Techno", "Afrobeats", "Reggae", "Reggaeton", "Latin", "Pop", "Rock", "Country", "Jazz", "Gospel", "EDM", "Amapiano", "Dancehall", "Trap", "Drill", "Jersey Club", "Afro House", "Soca", "Funk", "Soul", "Disco", "Drum & Bass", "UK Garage", "Bouyon", "Kompa", "Bachata", "Dembow", "Moombahton", "Go-Go", "Bounce", "Hyphy", "Baile Funk", "Open Format", "Other"];

export default function SetupPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [djId, setDjId] = useState("");

  const [stageName, setStageName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [urlSlug, setUrlSlug] = useState("");
  const [bio, setBio] = useState("");
  const [genres, setGenres] = useState<string[]>([]);
  const [instagram, setInstagram] = useState("");
  const [tiktok, setTiktok] = useState("");
  const [soundcloud, setSoundcloud] = useState("");
  const [spotify, setSpotify] = useState("");

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/signin"); return; }

      const { data: dj } = await supabase.from("djs").select("*").eq("id", user.id).single();
      if (!dj) { router.push("/signin"); return; }

      // If profile is already complete, go to dashboard
      if (dj.url_slug && dj.url_slug.trim() !== "") {
        router.push("/dashboard");
        return;
      }

      setDjId(user.id);
      setStageName(dj.stage_name || "");
      setUrlSlug(generateSlug(dj.stage_name || ""));
      setLoading(false);
    }
    load();
  }, [router]);

  function generateSlug(name: string) {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 30);
  }

  function handleStageNameChange(val: string) {
    setStageName(val);
    setUrlSlug(generateSlug(val));
  }

  function toggleGenre(g: string) {
    setGenres(prev => prev.includes(g) ? prev.filter(x => x !== g) : prev.length < 5 ? [...prev, g] : prev);
  }

  async function handleAvatarUpload(file: File) {
    if (!djId) return;
    setUploadingAvatar(true);
    const ext = file.name.split(".").pop() || "jpg";
    const path = djId + "/avatar." + ext;
    const { error: uploadError } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
    if (uploadError) { setError("Error uploading photo: " + uploadError.message); setUploadingAvatar(false); return; }
    const { data } = supabase.storage.from("avatars").getPublicUrl(path);
    const url = data.publicUrl + "?t=" + Date.now();
    setAvatarUrl(url);
    await supabase.from("djs").update({ avatar_url: url }).eq("id", djId);
    setUploadingAvatar(false);
  }

  async function handleFinish() {
    if (!stageName.trim()) { setError("Stage name is required"); return; }
    if (!urlSlug.trim()) { setError("URL slug is required"); return; }

    setSaving(true);
    setError("");

    // Check slug availability
    const { data: existing } = await supabase.from("djs").select("id").eq("url_slug", urlSlug).neq("id", djId).single();
    if (existing) { setError("That URL is taken — try another"); setSaving(false); return; }

    const { error: updateErr } = await supabase.from("djs").update({
      stage_name: stageName.trim(),
      url_slug: urlSlug.trim().toLowerCase(),
      bio: bio.trim() || null,
      genres: genres.length > 0 ? genres : null,
      instagram: instagram.trim() || null,
      tiktok: tiktok.trim() || null,
      soundcloud: soundcloud.trim() || null,
      spotify: spotify.trim() || null,
    }).eq("id", djId);

    if (updateErr) { setError(updateErr.message); setSaving(false); return; }
    router.push("/dashboard");
  }

  if (loading) return (
    <div className="min-h-screen bg-black flex items-center justify-center">
      <div className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: BRAND, borderTopColor: "transparent" }} />
    </div>
  );

  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center px-6" style={{ fontFamily: "Space Grotesk, sans-serif" }}>
      <div className="w-full max-w-sm">

        {/* Progress */}
        <div className="flex gap-2 mb-8">
          {[1, 2, 3].map(s => (
            <div key={s} className="flex-1 h-1 rounded-full transition-all" style={{ background: s <= step ? BRAND : "rgba(255,255,255,0.08)" }} />
          ))}
        </div>

        {/* Step 1: Name & URL */}
        {step === 1 && (
          <div>
            <h1 className="text-2xl font-black mb-1">Set up your profile</h1>
            <p className="text-sm text-gray-500 mb-8">This is how patrons will find you on Geaux</p>

            <div className="space-y-4">
              {/* Avatar Upload */}
              <div className="flex flex-col items-center mb-2">
                <label className="cursor-pointer group" htmlFor="avatar-upload">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="Avatar" className="w-24 h-24 rounded-full object-cover border-2 transition group-hover:opacity-80" style={{ borderColor: BRAND }} />
                  ) : (
                    <div className="w-24 h-24 rounded-full flex items-center justify-center transition group-hover:opacity-80" style={{ background: "rgba(0,151,167,0.15)", border: "2px dashed rgba(0,151,167,0.4)" }}>
                      <span className="text-3xl" style={{ color: BRAND }}>📷</span>
                    </div>
                  )}
                </label>
                <input id="avatar-upload" type="file" accept="image/*" className="hidden" onChange={e => { if (e.target.files?.[0]) handleAvatarUpload(e.target.files[0]); }} />
                <p className="text-xs text-gray-600 mt-2">{uploadingAvatar ? "Uploading..." : avatarUrl ? "Tap to change" : "Upload a photo"}</p>
              </div>

              <div>
                <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Stage Name</p>
                <input type="text" value={stageName} onChange={e => handleStageNameChange(e.target.value)}
                  placeholder="Your stage name"
                  className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition"
                  style={{ WebkitBoxShadow: "0 0 0px 1000px #000 inset", WebkitTextFillColor: "white" }} />
              </div>
              <div>
                <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Your Geaux URL</p>
                <div className="flex rounded-xl border border-white/10 overflow-hidden">
                  <span className="px-3 py-3 text-xs text-gray-600 border-r border-white/10 whitespace-nowrap bg-white/[0.02]">geaux.fm/dj/</span>
                  <input type="text" value={urlSlug} onChange={e => setUrlSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, ""))}
                    className="flex-1 bg-black px-3 py-3 text-sm text-white focus:outline-none"
                    style={{ WebkitBoxShadow: "0 0 0px 1000px #000 inset", WebkitTextFillColor: "white" }} />
                </div>
              </div>
              <div>
                <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Bio <span className="text-gray-700">(optional)</span></p>
                <textarea value={bio} onChange={e => setBio(e.target.value)} rows={3} maxLength={200}
                  placeholder="Tell patrons about your vibe..."
                  className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition resize-none" />
                <p className="text-right text-xs text-gray-700 mt-1">{bio.length}/200</p>
              </div>
            </div>

            {error && <p className="text-xs text-red-400 mt-3">{error}</p>}

            <button onClick={() => { if (!stageName.trim()) { setError("Stage name is required"); return; } setError(""); setStep(2); }}
              className="w-full py-4 rounded-xl font-black tracking-widest text-sm text-white mt-6 transition"
              style={{ background: BRAND }}>
              NEXT →
            </button>
          </div>
        )}

        {/* Step 2: Genres */}
        {step === 2 && (
          <div>
            <h1 className="text-2xl font-black mb-1">What do you spin?</h1>
            <p className="text-sm text-gray-500 mb-8">Pick up to 5 genres</p>

            <div className="flex flex-wrap gap-2 mb-6">
              {GENRE_OPTIONS.map(g => (
                <button key={g} onClick={() => toggleGenre(g)}
                  className="px-4 py-2 rounded-full text-xs font-bold transition"
                  style={{
                    background: genres.includes(g) ? BRAND : "rgba(255,255,255,0.04)",
                    border: "1px solid " + (genres.includes(g) ? BRAND : "rgba(255,255,255,0.1)"),
                    color: genres.includes(g) ? "white" : "#9CA3AF"
                  }}>
                  {g}
                </button>
              ))}
            </div>

            <p className="text-xs text-gray-600 mb-6">{genres.length}/5 selected</p>

            <div className="flex gap-3">
              <button onClick={() => setStep(1)}
                className="flex-1 py-4 rounded-xl font-black tracking-widest text-sm transition"
                style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "#9CA3AF" }}>
                ← BACK
              </button>
              <button onClick={() => setStep(3)}
                className="flex-1 py-4 rounded-xl font-black tracking-widest text-sm text-white transition"
                style={{ background: BRAND }}>
                NEXT →
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Socials */}
        {step === 3 && (
          <div>
            <h1 className="text-2xl font-black mb-1">Connect your socials</h1>
            <p className="text-sm text-gray-500 mb-8">Optional — helps patrons find you outside Geaux</p>

            <div className="space-y-3">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 px-4 py-3">
                <span className="text-sm">📸</span>
                <input type="text" value={instagram} onChange={e => setInstagram(e.target.value)}
                  placeholder="Instagram handle"
                  className="flex-1 bg-transparent text-sm text-white focus:outline-none" />
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 px-4 py-3">
                <span className="text-sm">🎵</span>
                <input type="text" value={tiktok} onChange={e => setTiktok(e.target.value)}
                  placeholder="TikTok handle"
                  className="flex-1 bg-transparent text-sm text-white focus:outline-none" />
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 px-4 py-3">
                <span className="text-sm">🔊</span>
                <input type="text" value={soundcloud} onChange={e => setSoundcloud(e.target.value)}
                  placeholder="SoundCloud URL"
                  className="flex-1 bg-transparent text-sm text-white focus:outline-none" />
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 px-4 py-3">
                <span className="text-sm">🎧</span>
                <input type="text" value={spotify} onChange={e => setSpotify(e.target.value)}
                  placeholder="Spotify URL"
                  className="flex-1 bg-transparent text-sm text-white focus:outline-none" />
              </div>
            </div>

            {error && <p className="text-xs text-red-400 mt-3">{error}</p>}

            <div className="flex gap-3 mt-6">
              <button onClick={() => setStep(2)}
                className="flex-1 py-4 rounded-xl font-black tracking-widest text-sm transition"
                style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "#9CA3AF" }}>
                ← BACK
              </button>
              <button onClick={handleFinish} disabled={saving}
                className="flex-1 py-4 rounded-xl font-black tracking-widest text-sm text-white transition disabled:opacity-50"
                style={{ background: BRAND }}>
                {saving ? "SAVING..." : "FINISH ✓"}
              </button>
            </div>

            <button onClick={() => { setInstagram(""); setTiktok(""); setSoundcloud(""); setSpotify(""); handleFinish(); }}
              className="w-full py-3 text-xs font-black tracking-widest uppercase text-gray-600 mt-3 transition hover:text-white">
              Skip for now
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

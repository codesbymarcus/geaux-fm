"use client";

import { useState, useEffect } from "react";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!);
import { useParams, useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";

const BRAND = "#0097A7";
const KEY_OPTIONS = ["C", "C#/Db", "D", "D#/Eb", "E", "F", "F#/Gb", "G", "G#/Ab", "A", "A#/Bb", "B"];
const GENRE_OPTIONS = ["Hip-Hop", "R&B", "House", "Techno", "Afrobeats", "Reggae", "Reggaeton", "Latin", "Pop", "Rock", "Country", "Jazz", "Gospel", "EDM", "Amapiano", "Dancehall", "Trap", "Drill", "Jersey Club", "Afro House", "Soca", "Funk", "Soul", "Disco", "Drum & Bass", "UK Garage", "Bounce", "Open Format", "Other"];

type FileUpload = { file: File | null; url: string; uploading: boolean };

export default function SubmitSongPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.stage_name as string;

  const [dj, setDj] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [clientSecret, setClientSecret] = useState("");
  const [showPayment, setShowPayment] = useState(false);
  const [paymentReady, setPaymentReady] = useState(false);
  const [wantsFeedback, setWantsFeedback] = useState(false);

  useEffect(() => {
    if (paymentReady) handleSubmit();
  }, [paymentReady]);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const [artistName, setArtistName] = useState("");
  const [artistEmail, setArtistEmail] = useState("");
  const [artistPhone, setArtistPhone] = useState("");
  const [artistInstagram, setArtistInstagram] = useState("");
  const [artistTiktok, setArtistTiktok] = useState("");
  const [artistSoundcloud, setArtistSoundcloud] = useState("");
  const [artistSpotify, setArtistSpotify] = useState("");
  const [songTitle, setSongTitle] = useState("");
  const [genre, setGenre] = useState("");
  const [bpm, setBpm] = useState("");
  const [songKey, setSongKey] = useState("");
  const [message, setMessage] = useState("");

  const [original, setOriginal] = useState<FileUpload>({ file: null, url: "", uploading: false });
  const [clean, setClean] = useState<FileUpload>({ file: null, url: "", uploading: false });
  const [dirty, setDirty] = useState<FileUpload>({ file: null, url: "", uploading: false });
  const [intro, setIntro] = useState<FileUpload>({ file: null, url: "", uploading: false });
  const [eightBar, setEightBar] = useState<FileUpload>({ file: null, url: "", uploading: false });
  const [acapella, setAcapella] = useState<FileUpload>({ file: null, url: "", uploading: false });
  const [instrumental, setInstrumental] = useState<FileUpload>({ file: null, url: "", uploading: false });
  const [artwork, setArtwork] = useState<FileUpload>({ file: null, url: "", uploading: false });

  useEffect(() => {
    async function load() {
      const { data } = await supabase.from("djs").select("id, stage_name, url_slug, avatar_url, submission_fee, feedback_fee").eq("url_slug", slug).single();
      if (data) setDj(data);
      setLoading(false);
    }
    load();
  }, [slug]);

  async function uploadFile(file: File, folder: string): Promise<string> {
    const ext = file.name.split(".").pop() || "mp3";
    const path = folder + "/" + Date.now() + "." + ext;
    const { error } = await supabase.storage.from("song-submissions").upload(path, file, { upsert: true });
    if (error) throw error;
    const { data } = supabase.storage.from("song-submissions").getPublicUrl(path);
    return data.publicUrl;
  }

  function FileInput({ label, state, setState, accept, required }: { label: string; state: FileUpload; setState: (s: FileUpload) => void; accept: string; required?: boolean }) {
    return (
      <div className="rounded-xl p-3" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs uppercase tracking-widest text-gray-500">{label} {required && <span style={{ color: "#f87171" }}>*</span>}</p>
          {state.file && <p className="text-xs" style={{ color: BRAND }}>Ready</p>}
        </div>
        <label className="block cursor-pointer">
          <div className="flex items-center gap-2 py-2 px-3 rounded-lg transition" style={{ background: state.file ? "rgba(0,151,167,0.1)" : "rgba(255,255,255,0.04)", border: "1px solid " + (state.file ? "rgba(0,151,167,0.3)" : "rgba(255,255,255,0.08)") }}>
            <span className="text-xs" style={{ color: state.file ? BRAND : "#6B7280" }}>{state.file ? state.file.name : "Choose file"}</span>
          </div>
          <input type="file" accept={accept} className="hidden" onChange={e => { if (e.target.files?.[0]) setState({ ...state, file: e.target.files[0] }); }} />
        </label>
      </div>
    );
  }

  async function handleSubmit() {
    if (!artistName.trim()) { setError("Artist name is required"); return; }
    if (!songTitle.trim()) { setError("Song title is required"); return; }
    if (!original.file) { setError("At least the original track is required"); return; }

    if (((dj.submission_fee || 0) + (wantsFeedback ? (dj.feedback_fee || 0) : 0)) > 0 && !paymentReady) {
      setError("");
      setSubmitting(true);
      try {
        const res = await fetch("/api/stripe/create-payment-intent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ djId: dj.id, amount: (dj.submission_fee || 0) + (wantsFeedback ? (dj.feedback_fee || 0) : 0), songTitle: songTitle.trim(), artist: artistName.trim() }),
        });
        const data = await res.json();
        if (data.error) { setError(data.error); setSubmitting(false); return; }
        setClientSecret(data.clientSecret);
        setShowPayment(true);
        setSubmitting(false);
        return;
      } catch (err: any) { setError(err.message || "Payment setup failed"); setSubmitting(false); return; }
    }

    setSubmitting(true);
    setError("");

    try {
      const folder = dj.id + "/" + Date.now();
      const originalUrl = await uploadFile(original.file, folder);
      const cleanUrl = clean.file ? await uploadFile(clean.file, folder) : null;
      const dirtyUrl = dirty.file ? await uploadFile(dirty.file, folder) : null;
      const introUrl = intro.file ? await uploadFile(intro.file, folder) : null;
      const eightBarUrl = eightBar.file ? await uploadFile(eightBar.file, folder) : null;
      const acapellaUrl = acapella.file ? await uploadFile(acapella.file, folder) : null;
      const instrumentalUrl = instrumental.file ? await uploadFile(instrumental.file, folder) : null;
      const artworkUrl = artwork.file ? await uploadFile(artwork.file, folder) : null;

      const { error: insertErr } = await supabase.from("song_submissions").insert({
        dj_id: dj.id,
        artist_name: artistName.trim(),
        artist_email: artistEmail.trim() || null,
        artist_phone: artistPhone.trim() || null,
        artist_instagram: artistInstagram.trim() || null,
        artist_tiktok: artistTiktok.trim() || null,
        artist_soundcloud: artistSoundcloud.trim() || null,
        artist_spotify: artistSpotify.trim() || null,
        song_title: songTitle.trim(),
        genre: genre || null,
        bpm: bpm ? parseInt(bpm) : null,
        song_key: songKey || null,
        has_clean: !!clean.file,
        has_dirty: !!dirty.file,
        has_intro: !!intro.file,
        has_8bar_intro: !!eightBar.file,
        has_acapella: !!acapella.file,
        has_instrumental: !!instrumental.file,
        original_url: originalUrl,
        clean_url: cleanUrl,
        dirty_url: dirtyUrl,
        intro_url: introUrl,
        eight_bar_url: eightBarUrl,
        acapella_url: acapellaUrl,
        instrumental_url: instrumentalUrl,
        artwork_url: artworkUrl,
        message: message.trim() || null,
        payment_amount: (dj.submission_fee || 0) + (wantsFeedback ? (dj.feedback_fee || 0) : 0),
        feedback_requested: wantsFeedback,
        feedback_fee_paid: wantsFeedback ? (dj.feedback_fee || 0) : 0,
        status: "pending",
      });

      if (insertErr) { setError(insertErr.message); setSubmitting(false); return; }
      setSuccess(true);
    } catch (err: any) {
      setError(err.message || "Upload failed");
    }
    setSubmitting(false);
  }

  if (loading) return (
    <div className="min-h-screen bg-black flex items-center justify-center">
      <div className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: BRAND, borderTopColor: "transparent" }} />
    </div>
  );

  if (!dj) return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center">
      <p className="text-sm text-gray-500">DJ not found</p>
    </div>
  );

  if (success) return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center px-6">
      <div className="text-center max-w-sm">
        <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6" style={{ background: "rgba(0,151,167,0.15)" }}>
          <span className="text-3xl" style={{ color: BRAND }}>&#10003;</span>
        </div>
        <h1 className="text-2xl font-black mb-3">Song Submitted!</h1>
        <p className="text-sm text-gray-500 mb-2">{songTitle} has been sent to {dj.stage_name}</p>
        <p className="text-xs text-gray-600 mb-8">They will review your submission and reach out if interested</p>
        <div className="space-y-3">
          <button onClick={() => { setSuccess(false); setSongTitle(""); setOriginal({ file: null, url: "", uploading: false }); setClean({ file: null, url: "", uploading: false }); setDirty({ file: null, url: "", uploading: false }); setIntro({ file: null, url: "", uploading: false }); setEightBar({ file: null, url: "", uploading: false }); setAcapella({ file: null, url: "", uploading: false }); setInstrumental({ file: null, url: "", uploading: false }); setArtwork({ file: null, url: "", uploading: false }); setMessage(""); }}
            className="w-full py-3 rounded-xl font-black text-xs tracking-widest uppercase text-white transition" style={{ background: BRAND }}>
            Submit Another Song
          </button>
          <a href={"/dj/" + slug} className="block w-full py-3 rounded-xl font-black text-xs tracking-widest uppercase text-center transition" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "#9CA3AF" }}>
            Back to {dj.stage_name}
          </a>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-black text-white" style={{ fontFamily: "Space Grotesk, sans-serif" }}>
      <div className="max-w-lg mx-auto px-6 py-8 pb-24">
        {/* Header */}
        <div className="mb-6">
          <a href={"/dj/" + slug} className="text-xs font-bold text-gray-600 hover:text-white transition">&#8592; Back to {dj.stage_name}</a>
        </div>

        <div className="text-center mb-8">
          {dj.avatar_url && <img src={dj.avatar_url} alt={dj.stage_name} className="w-16 h-16 rounded-full object-cover mx-auto mb-3" />}
          <h1 className="text-2xl font-black mb-1">Submit a Song</h1>
          <p className="text-sm text-gray-500">Send your track to {dj.stage_name} for play consideration</p>
          {dj.submission_fee > 0 && (
            <p className="text-xs mt-2" style={{ color: BRAND }}>Submission fee: ${(dj.submission_fee / 100).toFixed(2)}</p>
          )}
        </div>

        <div className="space-y-5">
          {/* Artist Info */}
          <div>
            <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Artist Name <span style={{ color: "#f87171" }}>*</span></p>
            <input type="text" value={artistName} onChange={e => setArtistName(e.target.value)}
              placeholder="Your artist/producer name"
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
          </div>

          <div>
            <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Email <span className="text-gray-700">(optional)</span></p>
            <input type="email" value={artistEmail} onChange={e => setArtistEmail(e.target.value)}
              placeholder="For DJ to contact you"
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
          </div>

          <div>
            <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Phone <span className="text-gray-700">(optional)</span></p>
            <input type="tel" value={artistPhone} onChange={e => setArtistPhone(e.target.value)}
              placeholder="For DJ to call or text you"
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
          </div>

          <div>
            <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Socials <span className="text-gray-700">(optional)</span></p>
            <div className="space-y-2">
              <input type="text" value={artistInstagram} onChange={e => setArtistInstagram(e.target.value)} placeholder="Instagram username"
                className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
              <input type="text" value={artistTiktok} onChange={e => setArtistTiktok(e.target.value)} placeholder="TikTok username"
                className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
              <input type="text" value={artistSoundcloud} onChange={e => setArtistSoundcloud(e.target.value)} placeholder="SoundCloud username"
                className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
              <input type="text" value={artistSpotify} onChange={e => setArtistSpotify(e.target.value)} placeholder="Spotify artist name or link"
                className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
            </div>
          </div>

          {/* Song Info */}
          <div>
            <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Song Title <span style={{ color: "#f87171" }}>*</span></p>
            <input type="text" value={songTitle} onChange={e => setSongTitle(e.target.value)}
              placeholder="Your track name"
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
          </div>

          <div>
            <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Genre <span className="text-gray-700">(optional)</span></p>
            <div className="flex flex-wrap gap-2">
              {GENRE_OPTIONS.slice(0, 12).map(g => (
                <button key={g} onClick={() => setGenre(genre === g ? "" : g)}
                  className="px-3 py-1.5 rounded-full text-xs font-bold transition"
                  style={{ background: genre === g ? BRAND : "rgba(255,255,255,0.04)", border: "1px solid " + (genre === g ? BRAND : "rgba(255,255,255,0.1)"), color: genre === g ? "white" : "#9CA3AF" }}>
                  {g}
                </button>
              ))}
              <button onClick={() => { const el = document.getElementById("genre-more"); if (el) el.classList.toggle("hidden"); }}
                className="px-3 py-1.5 rounded-full text-xs font-bold transition" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", color: "#6B7280" }}>
                More...
              </button>
            </div>
            <div id="genre-more" className="hidden flex flex-wrap gap-2 mt-2">
              {GENRE_OPTIONS.slice(12).map(g => (
                <button key={g} onClick={() => setGenre(genre === g ? "" : g)}
                  className="px-3 py-1.5 rounded-full text-xs font-bold transition"
                  style={{ background: genre === g ? BRAND : "rgba(255,255,255,0.04)", border: "1px solid " + (genre === g ? BRAND : "rgba(255,255,255,0.1)"), color: genre === g ? "white" : "#9CA3AF" }}>
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-3">
            <div className="flex-1">
              <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">BPM <span className="text-gray-700">(optional)</span></p>
              <input type="number" value={bpm} onChange={e => setBpm(e.target.value)}
                placeholder="e.g. 128"
                className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
            </div>
            <div className="flex-1">
              <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Key <span className="text-gray-700">(optional)</span></p>
              <select value={songKey} onChange={e => setSongKey(e.target.value)}
                className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition">
                <option value="">Select key</option>
                {KEY_OPTIONS.map(k => <option key={k} value={k}>{k}</option>)}
              </select>
            </div>
          </div>

          {/* File Uploads */}
          <div>
            <p className="text-xs uppercase tracking-widest text-gray-600 mb-3">Track Files</p>
            <div className="space-y-2">
              <FileInput label="Original / Main Mix" state={original} setState={setOriginal} accept="audio/*,.mp3,.wav,.aac,.m4a,.flac,.ogg,.aiff,.aif,.wma" required />
              <FileInput label="Clean Version" state={clean} setState={setClean} accept="audio/*,.mp3,.wav,.aac,.m4a,.flac,.ogg,.aiff,.aif,.wma" />
              <FileInput label="Dirty / Explicit Version" state={dirty} setState={setDirty} accept="audio/*,.mp3,.wav,.aac,.m4a,.flac,.ogg,.aiff,.aif,.wma" />
              <FileInput label="Straight Intro" state={intro} setState={setIntro} accept="audio/*,.mp3,.wav,.aac,.m4a,.flac,.ogg,.aiff,.aif,.wma" />
              <FileInput label="8-Bar Intro" state={eightBar} setState={setEightBar} accept="audio/*,.mp3,.wav,.aac,.m4a,.flac,.ogg,.aiff,.aif,.wma" />
              <FileInput label="Acapella" state={acapella} setState={setAcapella} accept="audio/*,.mp3,.wav,.aac,.m4a,.flac,.ogg,.aiff,.aif,.wma" />
              <FileInput label="Instrumental" state={instrumental} setState={setInstrumental} accept="audio/*,.mp3,.wav,.aac,.m4a,.flac,.ogg,.aiff,.aif,.wma" />
            </div>
          </div>

          {/* Artwork */}
          <FileInput label="Cover Artwork" state={artwork} setState={setArtwork} accept="image/*" />

          {/* Message */}
          <div>
            <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Message to DJ <span className="text-gray-700">(optional)</span></p>
            <textarea value={message} onChange={e => setMessage(e.target.value)} rows={3} maxLength={500}
              placeholder="Tell the DJ about your track..."
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition resize-none" />
          </div>

          {error && (
            <div className="rounded-xl px-4 py-3 text-sm text-red-400" style={{ background: "rgba(248,113,113,0.1)", border: "1px solid rgba(248,113,113,0.2)" }}>
              {error}
            </div>
          )}

          {dj.feedback_fee > 0 && (
            <div className="rounded-xl p-4" style={{ background: wantsFeedback ? "rgba(0,151,167,0.08)" : "rgba(255,255,255,0.03)", border: wantsFeedback ? "1px solid rgba(0,151,167,0.3)" : "1px solid rgba(255,255,255,0.08)", transition: "all 0.2s" }}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-white">Want DJ Feedback?</p>
                  <p className="text-[10px] text-gray-400 mt-0.5">Get honest, timestamped feedback on your track</p>
                </div>
                <button onClick={() => setWantsFeedback(!wantsFeedback)} className="px-4 py-2 rounded-xl font-black text-[10px] tracking-widest uppercase transition" style={{
                  background: wantsFeedback ? BRAND : "rgba(255,255,255,0.06)",
                  color: wantsFeedback ? "white" : "#9CA3AF",
                  border: wantsFeedback ? "none" : "1px solid rgba(255,255,255,0.1)"
                }}>
                  {wantsFeedback ? "ADDED" : "+ $" + (dj.feedback_fee / 100).toFixed(0)}
                </button>
              </div>
            </div>
          )}

          <button onClick={handleSubmit} disabled={submitting}
            className="w-full py-4 rounded-xl font-black tracking-widest text-sm text-white transition disabled:opacity-50"
            style={{ background: BRAND }}>
            {(() => { const total = (dj.submission_fee || 0) + (wantsFeedback ? (dj.feedback_fee || 0) : 0); return submitting ? "PROCESSING..." : total > 0 && !paymentReady ? "SUBMIT + PAY $" + (total / 100).toFixed(2) : "SUBMIT SONG"; })()}
          </button>

          <p className="text-xs text-gray-700 text-center">By submitting, you confirm you own or have rights to this music</p>

          {showPayment && clientSecret && (
            <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
              <div className="w-full max-w-md rounded-2xl p-6 space-y-4" style={{ background: "#111", border: "1px solid rgba(255,255,255,0.1)" }}>
                <p className="font-black text-white text-center">Complete Payment</p>
                <p className="text-xs text-gray-400 text-center">Submission fee: ${(dj.submission_fee / 100).toFixed(2)}</p>
                <Elements stripe={stripePromise} options={{ clientSecret, appearance: { theme: "night", variables: { colorPrimary: "#0097A7" } } }}>
                  <SubmissionPaymentForm onSuccess={() => { setShowPayment(false); setPaymentReady(true); }} onCancel={() => { setShowPayment(false); setSubmitting(false); }} />
                </Elements>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SubmissionPaymentForm({ onSuccess, onCancel }: { onSuccess: () => void; onCancel: () => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState("");

  const handlePay = async () => {
    if (!stripe || !elements) return;
    setPaying(true);
    setPayError("");
    const { error } = await stripe.confirmPayment({ elements, confirmParams: { return_url: window.location.href }, redirect: "if_required" });
    if (error) { setPayError(error.message || "Payment failed"); setPaying(false); return; }
    setPaying(false);
    onSuccess();
  };

  return (
    <div className="space-y-4">
      <PaymentElement options={{ layout: "tabs" }} />
      {payError && <p className="text-xs text-red-400 text-center">{payError}</p>}
      <button onClick={handlePay} disabled={paying || !stripe} className="w-full py-3.5 rounded-xl font-black text-sm tracking-wider uppercase text-white transition disabled:opacity-50" style={{ background: "#0097A7" }}>
        {paying ? "PROCESSING..." : "PAY NOW"}
      </button>
      <button onClick={onCancel} className="w-full text-center text-xs text-gray-500 py-2">Cancel</button>
    </div>
  );
}

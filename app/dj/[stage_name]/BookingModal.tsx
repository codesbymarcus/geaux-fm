"use client";

import { useState } from "react";
import { supabase } from "../../lib/supabase";

const BRAND = "#00897B";
const EVENT_TYPES = ["Birthday Party", "Wedding", "Corporate Event", "House Party", "Club Night", "College Event", "Holiday Party", "Other"];
const VIBES = ["Hip-Hop", "R&B", "House", "Afrobeats", "Top 40", "Old School", "Latin", "Mixed"];

export default function BookingModal({ djId, djName, djSlug, onClose }: {
  djId: string; djName: string; djSlug: string; onClose?: () => void;
}) {
  const [open, setOpen] = useState(!!onClose);
  const [step, setStep] = useState<"form" | "success">("form");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [eventType, setEventType] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [hours, setHours] = useState("3");
  const [location, setLocation] = useState("");
  const [guestCount, setGuestCount] = useState("");
  const [vibe, setVibe] = useState<string[]>([]);
  const [budget, setBudget] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [notes, setNotes] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");

  const handleClose = () => { if (onClose) onClose(); else setOpen(false); };
  const toggleVibe = (v: string) => setVibe(prev => prev.includes(v) ? prev.filter(x => x !== v) : [...prev, v]);

  const handleSubmit = async () => {
    if (!eventType || !eventDate || !location || !contactName || !contactEmail) {
      setError("Please fill in all required fields"); return;
    }
    setSubmitting(true); setError("");
    try {
      const { data: { user } } = await supabase.auth.getUser();
      let patronId: string | null = null;
      if (user?.id) {
        const { data: patronCheck } = await supabase.from("patrons").select("id").eq("id", user.id).single();
        if (patronCheck) patronId = user.id;
      }
      const { error: insertError } = await supabase.from("booking_requests").insert({
        dj_id: djId, patron_id: patronId, event_type: eventType,
        event_date: eventDate, start_time: startTime || null, hours: parseInt(hours) || null,
        location, guest_count: parseInt(guestCount) || null, vibe: vibe.join(", ") || null,
        budget: parseFloat(budget) || null, notes: notes || null, contact_name: contactName,
        contact_email: contactEmail, contact_phone: contactPhone || null, status: "pending",
        is_public: isPublic,
      });
      if (insertError) {
        console.error("Booking insert failed:", insertError);
        setError(insertError.message || "Something went wrong. Please try again.");
        setSubmitting(false);
        return;
      }
      setStep("success");
    } catch (e) {
      console.error("Booking submit exception:", e);
      setError("Something went wrong. Please try again.");
    }
    setSubmitting(false);
  };

  if (!open) {
    return (
      <button onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 font-black text-xs tracking-widest uppercase px-5 py-2 rounded-full hover:opacity-80 transition"
        style={{ background: "rgba(0,137,123,0.12)", border: "1px solid rgba(0,137,123,0.35)", color: "#00897B" }}>
        Book Me As Your DJ
      </button>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-[70] flex items-end sm:items-center justify-center" onClick={handleClose}>
      <div className="bg-black border border-white/10 rounded-t-2xl sm:rounded-2xl w-full sm:max-w-md max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        {step === "form" && (
          <div className="space-y-5">
            <div className="sticky top-0 z-10 bg-black flex justify-between items-start p-6 pb-0">
              <div>
                <h2 className="text-2xl font-black text-white">Book {djName}</h2>
                <p className="text-sm text-gray-500 mt-1">Fill out the details and {djName} will get back to you</p>
              </div>
              <button onClick={handleClose} className="text-gray-500 hover:text-white text-2xl leading-none ml-4 flex-shrink-0 mt-1">×</button>
            </div>
            <div className="px-6 pb-6 space-y-5">
            <div>
              <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Event Type <span className="text-red-500">*</span></p>
              <div className="grid grid-cols-2 gap-2">
                {EVENT_TYPES.map(t => (
                  <button key={t} onClick={() => setEventType(t)}
                    className="py-2.5 px-3 rounded-xl text-xs font-black text-left transition"
                    style={{ background: eventType === t ? "rgba(0,137,123,0.2)" : "rgba(255,255,255,0.03)", border: "1px solid " + (eventType === t ? BRAND : "rgba(255,255,255,0.08)"), color: eventType === t ? BRAND : "#9CA3AF" }}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Date <span className="text-red-500">*</span></p>
                <input type="date" value={eventDate} onChange={e => setEventDate(e.target.value)}
                  className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
              </div>
              <div>
                <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Start Time</p>
                <input type="time" value={startTime} onChange={e => setStartTime(e.target.value)}
                  className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Hours Needed</p>
                <select value={hours} onChange={e => setHours(e.target.value)}
                  className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition">
                  {[1,2,3,4,5,6,7,8].map(h => <option key={h} value={h}>{h} hour{h > 1 ? "s" : ""}</option>)}
                </select>
              </div>
              <div>
                <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Guest Count</p>
                <input type="number" value={guestCount} onChange={e => setGuestCount(e.target.value)} placeholder="~50"
                  className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
              </div>
            </div>
            <div>
              <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Location / Venue <span className="text-red-500">*</span></p>
              <input type="text" value={location} onChange={e => setLocation(e.target.value)} placeholder="Address or venue name"
                className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
            </div>
            <div>
              <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Music Vibe</p>
              <div className="flex flex-wrap gap-2">
                {VIBES.map(v => (
                  <button key={v} onClick={() => toggleVibe(v)}
                    className="px-3 py-1.5 rounded-full text-xs font-black transition"
                    style={{ background: vibe.includes(v) ? "rgba(0,137,123,0.2)" : "rgba(255,255,255,0.03)", border: "1px solid " + (vibe.includes(v) ? BRAND : "rgba(255,255,255,0.08)"), color: vibe.includes(v) ? BRAND : "#6B7280" }}>
                    {v}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Your Budget</p>
              <div className="flex items-center bg-black border border-white/10 rounded-xl overflow-hidden">
                <span className="pl-4 text-gray-500">$</span>
                <input type="number" value={budget} onChange={e => setBudget(e.target.value)} placeholder="0"
                  className="flex-1 bg-transparent px-2 py-3 text-sm text-white focus:outline-none" />
              </div>
            </div>
            <div>
              <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Event Visibility</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setIsPublic(true)}
                  className="py-2.5 px-3 rounded-xl text-xs font-black transition"
                  style={{ background: isPublic ? "rgba(0,137,123,0.2)" : "rgba(255,255,255,0.03)", border: "1px solid " + (isPublic ? BRAND : "rgba(255,255,255,0.08)"), color: isPublic ? BRAND : "#9CA3AF" }}>
                  Public — show on calendar
                </button>
                <button type="button" onClick={() => setIsPublic(false)}
                  className="py-2.5 px-3 rounded-xl text-xs font-black transition"
                  style={{ background: !isPublic ? "rgba(0,137,123,0.2)" : "rgba(255,255,255,0.03)", border: "1px solid " + (!isPublic ? BRAND : "rgba(255,255,255,0.08)"), color: !isPublic ? BRAND : "#9CA3AF" }}>
                  Private event
                </button>
              </div>
            </div>
            <div className="space-y-3">
              <p className="text-xs uppercase tracking-widest text-gray-600">Your Contact Info</p>
              <input type="text" value={contactName} onChange={e => setContactName(e.target.value)} placeholder="Your name *"
                className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
              <input type="email" value={contactEmail} onChange={e => setContactEmail(e.target.value)} placeholder="Email address *"
                className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
              <input type="tel" value={contactPhone} onChange={e => setContactPhone(e.target.value)} placeholder="Phone number (optional)"
                className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
            </div>
            <div>
              <p className="text-xs uppercase tracking-widest text-gray-600 mb-2">Additional Notes</p>
              <textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Any special requests, theme, equipment needs..." rows={3}
                className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition resize-none" />
            </div>
            {error && <p className="text-xs text-red-400 text-center">{error}</p>}
            <div className="rounded-xl p-3" style={{ background: "rgba(0,137,123,0.06)", border: "1px solid rgba(0,137,123,0.15)" }}>
              <p className="text-xs text-gray-600 text-center">TMD charges a <span className="font-black" style={{ color: BRAND }}>3% booking fee</span> — one of the lowest in the industry.</p>
            </div>
            <button onClick={handleSubmit} disabled={submitting}
              className="w-full py-4 rounded-xl font-black tracking-widest text-white text-sm transition disabled:opacity-50"
              style={{ background: BRAND }}>
              {submitting ? "SENDING REQUEST..." : "SEND BOOKING REQUEST →"}
            </button>
            </div>
          </div>
        )}
        {step === "success" && (
          <div className="p-8 text-center">
            <h2 className="text-2xl font-black text-white mb-2">Request Sent!</h2>
            <p className="text-gray-500 text-sm mb-2">{djName} has been notified and will get back to you soon.</p>
            <p className="text-xs text-gray-700 mb-8">Check your email for confirmation details.</p>
            <button onClick={handleClose} className="w-full py-4 rounded-xl font-black tracking-widest text-white text-sm transition" style={{ background: BRAND }}>DONE</button>
          </div>
        )}
      </div>
    </div>
  );
}

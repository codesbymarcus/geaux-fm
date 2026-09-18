"use client";

import { useState, useEffect } from "react";
import { supabase } from "../../lib/supabase";

const BRAND = "#0097A7";

const EVENT_TYPES = ["Birthday Party", "Wedding", "Corporate Event", "House Party", "Club Night", "College Event", "Holiday Party", "Festival", "Anniversary", "Graduation", "Baby Shower", "Block Party", "Fundraiser", "Other"];

const MUSIC_VIBES = ["Hip-Hop", "R&B", "House", "Afrobeats", "Top 40", "Old School", "Latin", "Mixed", "Reggae", "Reggaeton", "EDM", "Amapiano", "Jazz", "Gospel", "Country", "Rock", "Soca", "Dancehall", "Open Format"];

const EQUIPMENT_OPTIONS = [
  { id: "speakers", label: "Speakers", hasQty: true },
  { id: "subwoofers", label: "Subwoofers", hasQty: true },
  { id: "lights", label: "Lighting", hasQty: false, options: ["Basic", "Standard", "Premium", "Custom"] },
  { id: "mics", label: "Wireless Microphones", hasQty: true },
  { id: "controller", label: "DJ Controller / Decks", hasQty: false },
  { id: "mixer", label: "Mixer", hasQty: false },
  { id: "fog", label: "Fog Machine", hasQty: false },
  { id: "photobooth", label: "Photo Booth", hasQty: false },
  { id: "screen", label: "TV / Monitor / Screen", hasQty: true },
  { id: "uplighting", label: "Uplighting", hasQty: true },

];

const SERVICES_OPTIONS = [
  { id: "mc", label: "MC / Host" },
  { id: "photography", label: "Photography" },
  { id: "videography", label: "Videography" },
  { id: "livestream", label: "Live Streaming" },
  { id: "karaoke", label: "Karaoke Setup" },
  { id: "setup", label: "Early Setup / Soundcheck" },
  { id: "overtime", label: "Overtime Availability" },
];

export default function BookingModal({ djId, djName, djSlug, onClose }: {
  djId: string; djName: string; djSlug: string; onClose: () => void;
}) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  // Step 1: Event Details
  const [eventType, setEventType] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [hours, setHours] = useState("");
  const [guestCount, setGuestCount] = useState("");
  const [location, setLocation] = useState("");
  const [indoorOutdoor, setIndoorOutdoor] = useState<"indoor" | "outdoor" | "both" | "">("");
  const [visibility, setVisibility] = useState<"public" | "private">("private");

  // Step 2: Music & Vibe
  const [vibes, setVibes] = useState<string[]>([]);
  const [mustPlay, setMustPlay] = useState("");
  const [doNotPlay, setDoNotPlay] = useState("");
  const [specialRequests, setSpecialRequests] = useState("");

  // Step 3: Equipment & Services
  const [equipment, setEquipment] = useState<Record<string, { selected: boolean; qty?: number; option?: string }>>({});
  const [services, setServices] = useState<Record<string, boolean>>({});

  // Step 4: Budget & Contact
  const [budget, setBudget] = useState("");
  const [rateType, setRateType] = useState<"flat" | "hourly" | "negotiable">("negotiable");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    async function loadUser() {
      const { data: { user } } = await supabase.auth.getUser();
      if (user?.email) setContactEmail(user.email);
    }
    loadUser();
  }, []);

  const toggleVibe = (v: string) => {
    setVibes(prev => prev.includes(v) ? prev.filter(x => x !== v) : [...prev, v]);
  };

  const toggleEquipment = (id: string) => {
    setEquipment(prev => ({
      ...prev,
      [id]: { ...prev[id], selected: !prev[id]?.selected },
    }));
  };

  const setEquipmentQty = (id: string, qty: number) => {
    setEquipment(prev => ({
      ...prev,
      [id]: { ...prev[id], qty },
    }));
  };

  const setEquipmentOption = (id: string, option: string) => {
    setEquipment(prev => ({
      ...prev,
      [id]: { ...prev[id], option },
    }));
  };

  async function handleSubmit() {
    if (!eventType) { setError("Please select an event type"); return; }
    if (!eventDate) { setError("Please select a date"); return; }
    if (!contactName.trim()) { setError("Please enter your name"); return; }
    if (!contactEmail.trim()) { setError("Please enter your email"); return; }

    setSubmitting(true);
    setError("");

    const { data: { user } } = await supabase.auth.getUser();

    const selectedEquipment = Object.entries(equipment)
      .filter(([, v]) => v.selected)
      .map(([k, v]) => ({ item: k, qty: v.qty || 1, option: v.option || null }));

    const selectedServices = Object.entries(services)
      .filter(([, v]) => v)
      .map(([k]) => k);

    const { error: insertErr } = await supabase.from("booking_requests").insert({
      dj_id: djId,

      event_type: eventType,
      event_date: eventDate,
      start_time: startTime || null,
      hours: hours ? parseInt(hours) : null,
      guest_count: guestCount ? parseInt(guestCount) : null,
      location: location.trim() || null,
      indoor_outdoor: indoorOutdoor || null,
      is_public: visibility === 'public',
      music_vibes: vibes.length > 0 ? vibes : null,
      must_play_songs: mustPlay.trim() || null,
      do_not_play: doNotPlay.trim() || null,
      special_requests: specialRequests.trim() || null,
      equipment: selectedEquipment.length > 0 ? selectedEquipment : null,
      services: selectedServices.length > 0 ? selectedServices : null,
      budget: budget ? parseInt(budget) * 100 : null,
      rate_type: rateType,
      contact_name: contactName.trim(),
      contact_email: contactEmail.trim(),
      contact_phone: contactPhone.trim() || null,
      notes: notes.trim() || null,
      status: "pending",
    });

    if (insertErr) { setError(insertErr.message); setSubmitting(false); return; }

    // Notify DJ
    try {
      await fetch("/api/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ djId, title: "New Booking Request!", body: eventType + " on " + eventDate + " from " + contactName.trim() }),
      });
    } catch {}

    setSuccess(true);
    setSubmitting(false);
  }

  if (success) return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm px-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl p-6 text-center" style={{ background: "#111", border: "1px solid rgba(255,255,255,0.1)" }} onClick={e => e.stopPropagation()}>
        <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: "rgba(0,151,167,0.15)" }}>
          <span className="text-3xl" style={{ color: BRAND }}>&#10003;</span>
        </div>
        <h2 className="text-xl font-black text-white mb-2">Booking Request Sent!</h2>
        <p className="text-sm text-gray-500 mb-6">{djName} will review your request and get back to you at {contactEmail}</p>
        <button onClick={onClose} className="w-full py-3 rounded-xl font-black text-xs tracking-widest uppercase text-white transition" style={{ background: BRAND }}>DONE</button>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/90 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-lg rounded-t-2xl sm:rounded-2xl overflow-hidden" style={{ background: "#111", border: "1px solid rgba(255,255,255,0.1)", maxHeight: "90vh" }} onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <div>
            <h2 className="text-lg font-black text-white">Book {djName}</h2>
            <p className="text-xs text-gray-500">Step {step} of 4</p>
          </div>
          <button onClick={onClose} className="text-gray-600 hover:text-white transition text-xl">x</button>
        </div>

        {/* Progress Bar */}
        <div className="flex gap-1 px-5 py-2">
          {[1, 2, 3, 4].map(s => (
            <div key={s} className="flex-1 h-1 rounded-full transition-all" style={{ background: s <= step ? BRAND : "rgba(255,255,255,0.08)" }} />
          ))}
        </div>

        {/* Content */}
        <div className="px-5 py-4 overflow-y-auto" style={{ maxHeight: "65vh" }}>

          {/* STEP 1: Event Details */}
          {step === 1 && (
            <div className="space-y-4">
              <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Event Type <span style={{ color: "#f87171" }}>*</span></p>
              <div className="flex flex-wrap gap-2">
                {EVENT_TYPES.map(t => (
                  <button key={t} onClick={() => setEventType(t)}
                    className="px-3 py-2 rounded-xl text-xs font-bold transition"
                    style={{ background: eventType === t ? BRAND : "rgba(255,255,255,0.04)", border: "1px solid " + (eventType === t ? BRAND : "rgba(255,255,255,0.1)"), color: eventType === t ? "white" : "#9CA3AF" }}>
                    {t}
                  </button>
                ))}
              </div>

              <div className="flex gap-3">
                <div className="flex-1">
                  <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Date <span style={{ color: "#f87171" }}>*</span></p>
                  <input type="date" value={eventDate} onChange={e => setEventDate(e.target.value)}
                    className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
                </div>
                <div className="flex-1">
                  <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Start Time</p>
                  <input type="time" value={startTime} onChange={e => setStartTime(e.target.value)}
                    className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
                </div>
              </div>

              <div className="flex gap-3">
                <div className="flex-1">
                  <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Hours Needed</p>
                  <input type="number" min={1} max={24} value={hours} onChange={e => setHours(e.target.value)} placeholder="e.g. 5"
                    className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
                </div>
                <div className="flex-1">
                  <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Guest Count</p>
                  <input type="number" value={guestCount} onChange={e => setGuestCount(e.target.value)} placeholder="e.g. 150"
                    className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
                </div>
              </div>

              <div>
                <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Location / Venue <span style={{ color: "#f87171" }}>*</span></p>
                <input type="text" value={location} onChange={e => setLocation(e.target.value)} placeholder="Address or venue name"
                  className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
              </div>

              <div>
                <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Setting</p>
                <div className="flex gap-2">
                  {(["indoor", "outdoor", "both"] as const).map(o => (
                    <button key={o} onClick={() => setIndoorOutdoor(o)}
                      className="flex-1 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition"
                      style={{ background: indoorOutdoor === o ? BRAND : "rgba(255,255,255,0.04)", border: "1px solid " + (indoorOutdoor === o ? BRAND : "rgba(255,255,255,0.1)"), color: indoorOutdoor === o ? "white" : "#9CA3AF" }}>
                      {o}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Event Visibility</p>
                <div className="flex gap-2">
                  <button onClick={() => setVisibility("public")}
                    className="flex-1 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition"
                    style={{ background: visibility === "public" ? BRAND : "rgba(255,255,255,0.04)", border: "1px solid " + (visibility === "public" ? BRAND : "rgba(255,255,255,0.1)"), color: visibility === "public" ? "white" : "#9CA3AF" }}>
                    Public
                  </button>
                  <button onClick={() => setVisibility("private")}
                    className="flex-1 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition"
                    style={{ background: visibility === "private" ? BRAND : "rgba(255,255,255,0.04)", border: "1px solid " + (visibility === "private" ? BRAND : "rgba(255,255,255,0.1)"), color: visibility === "private" ? "white" : "#9CA3AF" }}>
                    Private
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Music & Vibe */}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <p className="text-xs uppercase tracking-widest text-gray-500 mb-2">Music Vibe</p>
                <div className="flex flex-wrap gap-2">
                  {MUSIC_VIBES.map(v => (
                    <button key={v} onClick={() => toggleVibe(v)}
                      className="px-3 py-1.5 rounded-full text-xs font-bold transition"
                      style={{ background: vibes.includes(v) ? BRAND : "rgba(255,255,255,0.04)", border: "1px solid " + (vibes.includes(v) ? BRAND : "rgba(255,255,255,0.1)"), color: vibes.includes(v) ? "white" : "#9CA3AF" }}>
                      {v}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Must-Play Songs</p>
                <textarea value={mustPlay} onChange={e => setMustPlay(e.target.value)} rows={3} placeholder="List songs that must be played..."
                  className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition resize-none" />
              </div>

              <div>
                <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Do Not Play</p>
                <textarea value={doNotPlay} onChange={e => setDoNotPlay(e.target.value)} rows={2} placeholder="Songs or genres to avoid..."
                  className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition resize-none" />
              </div>

              <div>
                <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Special Requests</p>
                <textarea value={specialRequests} onChange={e => setSpecialRequests(e.target.value)} rows={2} placeholder="First dance song, announcements, etc..."
                  className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition resize-none" />
              </div>
            </div>
          )}

          {/* STEP 3: Equipment & Services */}
          {step === 3 && (
            <div className="space-y-4">
              <div>
                <p className="text-xs uppercase tracking-widest text-gray-500 mb-2">Equipment Needed</p>
                <p className="text-xs text-gray-700 mb-3">Select what you need the DJ to bring</p>
                <div className="space-y-2">
                  {EQUIPMENT_OPTIONS.map(eq => (
                    <div key={eq.id} className="rounded-xl p-3 transition" style={{ background: equipment[eq.id]?.selected ? "rgba(0,151,167,0.08)" : "rgba(255,255,255,0.03)", border: "1px solid " + (equipment[eq.id]?.selected ? "rgba(0,151,167,0.3)" : "rgba(255,255,255,0.08)") }}>
                      <div className="flex items-center justify-between">
                        <button onClick={() => toggleEquipment(eq.id)} className="flex items-center gap-2 flex-1 text-left">
                          <div className="w-5 h-5 rounded flex items-center justify-center" style={{ background: equipment[eq.id]?.selected ? BRAND : "rgba(255,255,255,0.08)", border: "1px solid " + (equipment[eq.id]?.selected ? BRAND : "rgba(255,255,255,0.15)") }}>
                            {equipment[eq.id]?.selected && <span className="text-white text-xs">&#10003;</span>}
                          </div>
                          <span className="text-sm text-white font-bold">{eq.label}</span>
                        </button>
                        {equipment[eq.id]?.selected && eq.hasQty && (
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-500">Qty:</span>
                            <input type="number" min={1} max={20} value={equipment[eq.id]?.qty || 1}
                              onChange={e => setEquipmentQty(eq.id, parseInt(e.target.value) || 1)}
                              className="w-14 bg-black border border-white/10 rounded-lg px-2 py-1 text-sm text-white text-center focus:outline-none" />
                          </div>
                        )}
                      </div>
                      {equipment[eq.id]?.selected && eq.options && (
                        <div className="flex gap-2 mt-2 ml-7">
                          {eq.options.map(opt => (
                            <button key={opt} onClick={() => setEquipmentOption(eq.id, opt)}
                              className="px-2 py-1 rounded-lg text-xs font-bold transition"
                              style={{ background: equipment[eq.id]?.option === opt ? BRAND : "rgba(255,255,255,0.04)", border: "1px solid " + (equipment[eq.id]?.option === opt ? BRAND : "rgba(255,255,255,0.1)"), color: equipment[eq.id]?.option === opt ? "white" : "#9CA3AF" }}>
                              {opt}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs uppercase tracking-widest text-gray-500 mb-2">Additional Services</p>
                <div className="space-y-2">
                  {SERVICES_OPTIONS.map(svc => (
                    <button key={svc.id} onClick={() => setServices(prev => ({ ...prev, [svc.id]: !prev[svc.id] }))}
                      className="flex items-center gap-2 w-full rounded-xl p-3 text-left transition"
                      style={{ background: services[svc.id] ? "rgba(0,151,167,0.08)" : "rgba(255,255,255,0.03)", border: "1px solid " + (services[svc.id] ? "rgba(0,151,167,0.3)" : "rgba(255,255,255,0.08)") }}>
                      <div className="w-5 h-5 rounded flex items-center justify-center" style={{ background: services[svc.id] ? BRAND : "rgba(255,255,255,0.08)", border: "1px solid " + (services[svc.id] ? BRAND : "rgba(255,255,255,0.15)") }}>
                        {services[svc.id] && <span className="text-white text-xs">&#10003;</span>}
                      </div>
                      <span className="text-sm text-white font-bold">{svc.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: Budget & Contact */}
          {step === 4 && (
            <div className="space-y-4">
              <div>
                <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Your Budget</p>
                <div className="flex items-center gap-2">
                  <span className="text-lg text-gray-500">$</span>
                  <input type="number" value={budget} onChange={e => setBudget(e.target.value)} placeholder="0"
                    className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
                </div>
              </div>

              <div>
                <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Rate Preference</p>
                <div className="flex gap-2">
                  {(["flat", "hourly", "negotiable"] as const).map(r => (
                    <button key={r} onClick={() => setRateType(r)}
                      className="flex-1 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition"
                      style={{ background: rateType === r ? BRAND : "rgba(255,255,255,0.04)", border: "1px solid " + (rateType === r ? BRAND : "rgba(255,255,255,0.1)"), color: rateType === r ? "white" : "#9CA3AF" }}>
                      {r === "flat" ? "Flat Rate" : r === "hourly" ? "Hourly" : "Negotiable"}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Your Name <span style={{ color: "#f87171" }}>*</span></p>
                <input type="text" value={contactName} onChange={e => setContactName(e.target.value)} placeholder="Full name"
                  className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
              </div>

              <div>
                <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Email <span style={{ color: "#f87171" }}>*</span></p>
                <input type="email" value={contactEmail} onChange={e => setContactEmail(e.target.value)} placeholder="you@example.com"
                  className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
              </div>

              <div>
                <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Phone <span className="text-gray-700">(optional)</span></p>
                <input type="tel" value={contactPhone} onChange={e => setContactPhone(e.target.value)} placeholder="(555) 555-5555"
                  className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
              </div>

              <div>
                <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Anything Else</p>
                <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3} placeholder="Any other details..."
                  className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition resize-none" />
              </div>

              {error && (
                <div className="rounded-xl px-4 py-3 text-sm text-red-400" style={{ background: "rgba(248,113,113,0.1)", border: "1px solid rgba(248,113,113,0.2)" }}>
                  {error}
                </div>
              )}

              <p className="text-xs text-gray-700 text-center">Geaux charges a 3% booking fee upon contract completion</p>
            </div>
          )}
        </div>

        {/* Footer Navigation */}
        <div className="px-5 py-4 pb-24 border-t border-white/5 flex gap-3">
          {step > 1 && (
            <button onClick={() => setStep((step - 1) as 1 | 2 | 3 | 4)}
              className="flex-1 py-3 rounded-xl font-black text-xs tracking-widest uppercase transition"
              style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "#9CA3AF" }}>
              Back
            </button>
          )}
          {step < 4 ? (
            <button onClick={() => {
              if (step === 1 && !eventType) { setError("Please select an event type"); return; }
              if (step === 1 && !eventDate) { setError("Please select a date"); return; }
              setError("");
              setStep((step + 1) as 1 | 2 | 3 | 4);
            }}
              className="flex-1 py-3 rounded-xl font-black text-xs tracking-widest uppercase text-white transition"
              style={{ background: BRAND }}>
              Next
            </button>
          ) : (
            <button onClick={handleSubmit} disabled={submitting}
              className="flex-1 py-3 rounded-xl font-black text-xs tracking-widest uppercase text-white transition disabled:opacity-50"
              style={{ background: BRAND }}>
              {submitting ? "SENDING..." : "SUBMIT BOOKING REQUEST"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

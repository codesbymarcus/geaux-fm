"use client";

import { useState } from "react";
import { supabase } from "../lib/supabase";

type Props = {
  djId: string;
  djName: string;
  djSlug: string;
  onClose: () => void;
  startAtTip?: boolean;
};

const TIP_OPTIONS = [2, 5, 10, 20];
const BRAND_GREEN = "#5DCAA5";

export default function RequestModal({ djId, djName, djSlug, onClose, startAtTip = false }: Props) {
  const [step, setStep] = useState<"song" | "tip" | "success">(startAtTip ? "tip" : "song");
  const [songTitle, setSongTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [patronName, setPatronName] = useState("");
  const [message, setMessage] = useState("");
  const [tipChoice, setTipChoice] = useState<"add" | "skip" | null>(null);
  const [tipAmount, setTipAmount] = useState<number | null>(null);
  const [customTip, setCustomTip] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const isTipOnly = startAtTip;

  const handleSongPageAction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!songTitle.trim()) {
      setError("Song title is required");
      return;
    }
    setError("");
    if (tipChoice === "add") {
      setStep("tip");
    } else {
      handleSubmit(0);
    }
  };

  const handleSubmit = async (finalTip: number) => {
    setSubmitting(true);
    setError("");

    const commentParts = [];
    if (patronName.trim()) commentParts.push("From: " + patronName.trim());
    if (message.trim()) commentParts.push(message.trim());
    const comment = commentParts.join(" — ") || null;

    const insertData: Record<string, unknown> = {
      dj_id: djId,
      status: "pending",
      tip_amount: finalTip,
    };

    if (isTipOnly) {
      insertData.song_title = "[Tip only]";
      insertData.artist = null;
      insertData.comment = patronName.trim() ? "Tip from " + patronName.trim() : "Tip";
    } else {
      insertData.song_title = songTitle.trim();
      insertData.artist = artist.trim() || null;
      insertData.comment = comment;
    }

    const { error: insertError } = await supabase.from("song_requests").insert(insertData);

    if (insertError) {
      setError(insertError.message);
      setSubmitting(false);
      return;
    }

    setTipAmount(finalTip);
    setStep("success");
    setTimeout(() => {
      window.location.href = "/dj/" + djSlug;
    }, 2000);
  };

  const handlePickTip = (amount: number) => {
    handleSubmit(amount);
  };

  const handleCustomTip = () => {
    const amt = parseFloat(customTip);
    if (isNaN(amt) || amt < 1) {
      setError("Enter a valid amount ($1+)");
      return;
    }
    handleSubmit(amt);
  };

  return (
    <div
      className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="bg-zinc-950 rounded-t-2xl sm:rounded-2xl w-full sm:max-w-md max-h-[90vh] overflow-hidden flex flex-col"
        style={{ border: "1px solid " + BRAND_GREEN + "4D" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5 flex-shrink-0">
          <div>
            <p className="text-[10px] tracking-[0.25em] uppercase font-medium" style={{ color: BRAND_GREEN }}>
              {isTipOnly ? "Tipping" : "Requesting from"}
            </p>
            <p className="text-sm font-bold text-white">{djName}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-2xl leading-none">
            ×
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">

          {step === "song" && (
            <form onSubmit={handleSongPageAction} className="space-y-4">
              <div>
                <label className="text-[10px] uppercase tracking-widest text-gray-500 block mb-2">
                  Song Title *
                </label>
                <input
                  type="text"
                  required
                  value={songTitle}
                  onChange={(e) => setSongTitle(e.target.value)}
                  placeholder="What do you want to hear?"
                  autoFocus
                  style={{ color: "white" }}
                  className="w-full bg-zinc-900 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none transition"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-widest text-gray-500 block mb-2">
                  Artist
                </label>
                <input
                  type="text"
                  value={artist}
                  onChange={(e) => setArtist(e.target.value)}
                  placeholder="Who's it by? (optional)"
                  style={{ color: "white" }}
                  className="w-full bg-zinc-900 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none transition"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-widest text-gray-500 block mb-2">
                  Your Name
                </label>
                <input
                  type="text"
                  value={patronName}
                  onChange={(e) => setPatronName(e.target.value)}
                  placeholder="So the DJ knows who to thank (optional)"
                  style={{ color: "white" }}
                  className="w-full bg-zinc-900 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none transition"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-widest text-gray-500 block mb-2">
                  Message
                </label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Say hi, dedicate it, whatever (optional)"
                  rows={2}
                  style={{ color: "white" }}
                  className="w-full bg-zinc-900 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none transition resize-none"
                />
              </div>

              <div className="pt-2">
                <p className="text-[10px] uppercase tracking-widest text-gray-500 block mb-2 text-center">
                  Want to tip the DJ?
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTipChoice("skip")}
                    className="py-3 rounded font-bold tracking-wider text-xs transition"
                    style={{
                      background: tipChoice === "skip" ? "rgba(93, 202, 165, 0.15)" : "transparent",
                      border: "1px solid " + (tipChoice === "skip" ? BRAND_GREEN : "rgba(255, 255, 255, 0.15)"),
                      color: tipChoice === "skip" ? BRAND_GREEN : "#aaa",
                    }}
                  >
                    SKIP TIP
                  </button>
                  <button
                    type="button"
                    onClick={() => setTipChoice("add")}
                    className="py-3 rounded font-bold tracking-wider text-xs transition"
                    style={{
                      background: tipChoice === "add" ? "rgba(93, 202, 165, 0.15)" : "transparent",
                      border: "1px solid " + (tipChoice === "add" ? BRAND_GREEN : "rgba(255, 255, 255, 0.15)"),
                      color: tipChoice === "add" ? BRAND_GREEN : "#aaa",
                    }}
                  >
                    ADD TIP
                  </button>
                </div>
              </div>

              {error && (
                <p className="text-xs text-red-400">{error}</p>
              )}
            </form>
          )}

          {step === "tip" && (
            <div className="space-y-5">
              <div className="text-center">
                <p className="text-2xl font-semibold text-white mb-1">
                  {isTipOnly ? "Send a tip" : "Pick an amount"}
                </p>
                <p className="text-sm text-gray-400">
                  {isTipOnly ? "DJs love it" : "Add to your request"}
                </p>
              </div>

              {isTipOnly && (
                <div>
                  <label className="text-[10px] uppercase tracking-widest text-gray-500 block mb-2">
                    Your Name (optional)
                  </label>
                  <input
                    type="text"
                    value={patronName}
                    onChange={(e) => setPatronName(e.target.value)}
                    placeholder="So the DJ knows who to thank"
                    style={{ color: "white" }}
                    className="w-full bg-zinc-900 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none transition"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {TIP_OPTIONS.map((amount) => (
                  <button
                    key={amount}
                    onClick={() => handlePickTip(amount)}
                    disabled={submitting}
                    className="font-bold text-lg py-4 rounded transition disabled:opacity-50"
                    style={{
                      background: "rgba(93, 202, 165, 0.1)",
                      border: "1px solid rgba(93, 202, 165, 0.4)",
                      color: "white",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = "rgba(93, 202, 165, 0.25)";
                      e.currentTarget.style.borderColor = BRAND_GREEN;
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = "rgba(93, 202, 165, 0.1)";
                      e.currentTarget.style.borderColor = "rgba(93, 202, 165, 0.4)";
                    }}
                  >
                    ${amount}
                  </button>
                ))}
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-widest text-gray-500 block mb-2 text-center">
                  Or custom amount
                </p>
                <div className="flex gap-2">
                  <div className="flex-1 bg-zinc-900 border border-white/10 rounded flex items-center overflow-hidden">
                    <span className="px-3 py-3 text-gray-500">$</span>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={customTip}
                      onChange={(e) => setCustomTip(e.target.value)}
                      placeholder="0"
                      style={{ color: "white" }}
                      className="flex-1 bg-transparent py-3 text-sm focus:outline-none w-full"
                    />
                  </div>
                  <button
                    onClick={handleCustomTip}
                    disabled={submitting || !customTip}
                    className="text-white px-4 rounded font-semibold text-sm transition disabled:opacity-30"
                    style={{ background: BRAND_GREEN }}
                  >
                    SEND
                  </button>
                </div>
              </div>
              {error && (
                <p className="text-xs text-red-400 text-center">{error}</p>
              )}
              <p className="text-[10px] text-center text-gray-600">
                Tips are not processed yet — payment coming soon. Your DJ will see the amount.
              </p>
            </div>
          )}

          {step === "success" && (
            <div className="text-center py-10">
              <div
                className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5"
                style={{ background: "rgba(93, 202, 165, 0.2)" }}
              >
                <span className="text-3xl" style={{ color: BRAND_GREEN }}>✓</span>
              </div>
              <p className="text-xl font-semibold text-white mb-2">
                {isTipOnly ? "Tip sent!" : "Request sent!"}
              </p>
              <p className="text-sm text-gray-400 mb-1">
                {tipAmount && tipAmount > 0 ? "$" + tipAmount + " to " + djName : "Sent"}
              </p>
              <p className="text-xs text-gray-500 mt-6">Taking you to {djName}&apos;s page...</p>
            </div>
          )}

        </div>

        {step === "song" && (
          <div className="px-5 py-4 border-t border-white/5 flex-shrink-0">
            <button
              onClick={handleSongPageAction}
              disabled={submitting || tipChoice === null}
              className="w-full text-white font-bold tracking-wider text-sm py-4 rounded transition disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ background: tipChoice === null ? "#3a5d4d" : BRAND_GREEN }}
            >
              {tipChoice === null
                ? "PICK SKIP OR ADD TIP ABOVE"
                : tipChoice === "skip"
                ? (submitting ? "SUBMITTING..." : "SUBMIT REQUEST")
                : "NEXT →"}
            </button>
          </div>
        )}

      </div>
    </div>
  );
}

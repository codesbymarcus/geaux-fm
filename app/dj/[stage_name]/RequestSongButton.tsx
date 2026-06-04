"use client";

import { useState } from "react";
import { supabase } from "../../lib/supabase";

export default function RequestSongButton({ djId, djName }: { djId: string; djName: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [songTitle, setSongTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [patronName, setPatronName] = useState("");
  const [message, setMessage] = useState("");

  const handleClose = () => {
    setIsOpen(false);
    setTimeout(() => {
      setSubmitted(false);
      setSongTitle("");
      setArtist("");
      setPatronName("");
      setMessage("");
      setErrorMsg("");
    }, 300);
  };

  const handleSubmit = async () => {
    if (!songTitle.trim()) {
      setErrorMsg("Song title is required");
      return;
    }
    setSubmitting(true);
    setErrorMsg("");

    const commentText = message.trim() && patronName.trim()
      ? patronName.trim() + ": " + message.trim()
      : message.trim()
        ? message.trim()
        : patronName.trim()
          ? "From: " + patronName.trim()
          : null;

    const { error } = await supabase.from("song_requests").insert({
      dj_id: djId,
      song_title: songTitle.trim(),
      artist: artist.trim() || null,
      comment: commentText,
      tip_amount: 0,
      status: "pending",
    });

    setSubmitting(false);

    if (error) {
      console.error("Submit error:", error);
      setErrorMsg("Error: " + error.message);
    } else {
      setSubmitted(true);
    }
  };

  return (
    <>
      <button onClick={() => setIsOpen(true)} className="w-full bg-white text-black font-bold tracking-wider text-sm py-5 rounded hover:bg-gray-200 transition">
        REQUEST A SONG
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm" onClick={handleClose}>
          <div
            className="w-full max-w-md bg-zinc-950 border-t sm:border border-white/10 rounded-t-2xl sm:rounded-2xl flex flex-col max-h-[90vh] sm:max-h-[85vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {submitted ? (
              <div className="text-center py-8 px-6">
                <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-green-500/20 border border-green-400/40 flex items-center justify-center">
                  <svg className="w-8 h-8 text-green-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                </div>
                <h2 className="text-2xl font-light tracking-tight mb-2">Request sent!</h2>
                <p className="text-sm text-gray-400 mb-2">{djName} will see &quot;{songTitle}&quot; in their queue.</p>
                {patronName && <p className="text-xs text-gray-500 mb-8">Submitted by {patronName}</p>}
                <button onClick={handleClose} className="w-full bg-white text-black font-bold tracking-wider text-sm py-4 rounded hover:bg-gray-200 transition">
                  DONE
                </button>
              </div>
            ) : (
              <>
                <div className="flex justify-between items-start p-6 pb-4 border-b border-white/5 flex-shrink-0">
                  <div>
                    <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Request a song</p>
                    <h2 className="text-2xl font-light tracking-tight">to {djName}</h2>
                  </div>
                  <button onClick={handleClose} className="text-gray-500 hover:text-white text-2xl leading-none">×</button>
                </div>

                <div className="flex-1 overflow-y-auto px-6 py-4">
                  <div className="space-y-4">
                    <label className="block">
                      <span className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">Song Title *</span>
                      <input type="text" value={songTitle} onChange={(e) => setSongTitle(e.target.value)} placeholder="e.g. Murder She Wrote" className="w-full bg-zinc-900 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none focus:border-white/30 transition" />
                    </label>

                    <label className="block">
                      <span className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">Artist (optional)</span>
                      <input type="text" value={artist} onChange={(e) => setArtist(e.target.value)} placeholder="e.g. Chaka Demus" className="w-full bg-zinc-900 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none focus:border-white/30 transition" />
                    </label>

                    <label className="block">
                      <span className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">Your Name (optional)</span>
                      <input type="text" value={patronName} onChange={(e) => setPatronName(e.target.value)} placeholder="So the DJ knows who to thank" className="w-full bg-zinc-900 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none focus:border-white/30 transition" />
                    </label>

                    <label className="block">
                      <span className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">Message (optional)</span>
                      <textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="e.g. It is my birthday!" rows={2} className="w-full bg-zinc-900 border border-white/10 rounded px-4 py-3 text-sm focus:outline-none focus:border-white/30 transition resize-none" />
                    </label>
                  </div>

                  {errorMsg && (
                    <p className="text-xs text-red-400 mt-4">{errorMsg}</p>
                  )}
                </div>

                <div className="p-6 pt-4 border-t border-white/5 flex-shrink-0 bg-zinc-950">
                  <button onClick={handleSubmit} disabled={submitting || !songTitle.trim()} className="w-full bg-white text-black font-bold tracking-wider text-sm py-4 rounded hover:bg-gray-200 transition disabled:opacity-50 disabled:cursor-not-allowed">
                    {submitting ? "SENDING..." : "SEND REQUEST"}
                  </button>
                  <p className="text-xs text-gray-500 text-center mt-3">No payment required. Just a song request.</p>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
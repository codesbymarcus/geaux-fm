"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { jsPDF } from "jspdf";

const BRAND = "#0097A7";

type Comment = {
  id: string;
  timestamp_seconds: number;
  comment_text: string | null;
  audio_url: string | null;
  created_at: string;
};

type Props = {
  src: string;
  submissionId: string;
  djId: string;
  songTitle: string;
  artistName: string;
  compact?: boolean;
  overallFeedback?: string | null;
};

export default function WaveformPlayer({ src, submissionId, djId, songTitle, artistName, compact = false, overallFeedback }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const animFrameRef = useRef<number>(0);
  const waveDataRef = useRef<number[]>([]);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [comments, setComments] = useState<Comment[]>([]);
  const [addingAt, setAddingAt] = useState<number | null>(null);
  const [commentText, setCommentText] = useState("");
  const [sendingComment, setSendingComment] = useState(false);
  const voiceInputRef = useRef<HTMLInputElement>(null);
  const [waveReady, setWaveReady] = useState(false);

  useEffect(() => {
    if (compact) return;
    (async () => {
      const { data } = await supabase.from("submission_comments").select("*").eq("submission_id", submissionId).order("timestamp_seconds", { ascending: true });
      if (data) setComments(data);
    })();
  }, [submissionId, compact]);

  useEffect(() => {
    (async () => {
      try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const res = await fetch(src);
        const buf = await res.arrayBuffer();
        const audio = await ctx.decodeAudioData(buf);
        const raw = audio.getChannelData(0);
        const bars = compact ? 80 : 200;
        const blockSize = Math.floor(raw.length / bars);
        const wave: number[] = [];
        for (let i = 0; i < bars; i++) {
          let peak = 0;
          for (let j = 0; j < blockSize; j++) {
            const abs = Math.abs(raw[i * blockSize + j]);
            if (abs > peak) peak = abs;
          }
          wave.push(peak);
        }
        const max = Math.max(...wave);
        waveDataRef.current = wave.map(v => v / max);
        setWaveReady(true);
        drawWave(0);
        ctx.close();
      } catch { setWaveReady(true); }
    })();
  }, [src, compact]);

  const drawWave = useCallback((prog: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const wave = waveDataRef.current;
    if (wave.length === 0) return;

    const barW = Math.max(1.5, (w / wave.length) * 0.7);
    const gap = (w - barW * wave.length) / (wave.length - 1);
    const mid = h / 2;
    const topH = compact ? h * 0.42 : h * 0.42;
    const botH = compact ? h * 0.28 : h * 0.28;

    wave.forEach((v, i) => {
      const x = i * (barW + gap);
      const isPast = i / wave.length <= prog;

      const topBar = Math.max(1, v * topH);
      ctx.fillStyle = isPast ? BRAND : "rgba(255,255,255,0.18)";
      ctx.beginPath();
      ctx.roundRect(x, mid - topBar, barW, topBar, barW / 2);
      ctx.fill();

      const botBar = Math.max(1, v * botH);
      ctx.fillStyle = isPast ? "rgba(0,151,167,0.4)" : "rgba(255,255,255,0.08)";
      ctx.beginPath();
      ctx.roundRect(x, mid + 1, barW, botBar, barW / 2);
      ctx.fill();
    });

    // Playhead line
    if (prog > 0 && prog < 1) {
      const px = prog * w;
      ctx.strokeStyle = "rgba(255,255,255,0.6)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, h);
      ctx.stroke();
    }

    // Comment markers
    if (!compact && comments.length > 0 && duration > 0) {
      comments.forEach(c => {
        const mx = (c.timestamp_seconds / duration) * w;
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath();
        ctx.moveTo(mx, h - 8);
        ctx.lineTo(mx - 3, h);
        ctx.lineTo(mx + 3, h);
        ctx.closePath();
        ctx.fill();
      });
    }

    // Add-at marker
    if (addingAt !== null && duration > 0) {
      const mx = (addingAt / duration) * w;
      ctx.strokeStyle = "#f87171";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(mx, 0);
      ctx.lineTo(mx, h);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }, [comments, duration, addingAt, compact]);

  useEffect(() => {
    if (!playing) return;
    const tick = () => {
      const audio = audioRef.current;
      if (audio && audio.duration) {
        const p = audio.currentTime / audio.duration;
        setProgress(p);
        setCurrentTime(audio.currentTime);
        drawWave(p);
      }
      animFrameRef.current = requestAnimationFrame(tick);
    };
    animFrameRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animFrameRef.current);
  }, [playing, drawWave]);

  useEffect(() => { if (waveReady) drawWave(progress); }, [waveReady, comments, addingAt, drawWave, progress]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    document.querySelectorAll("audio").forEach(a => { if (a !== audio) a.pause(); });
    if (playing) { audio.pause(); setPlaying(false); }
    else { audio.play(); setPlaying(true); }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const audio = audioRef.current;
    if (!canvas || !audio || !audio.duration) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const ratio = x / rect.width;
    audio.currentTime = ratio * audio.duration;
    setProgress(ratio);
    setCurrentTime(audio.currentTime);
    drawWave(ratio);
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (compact) return;
    const canvas = canvasRef.current;
    const audio = audioRef.current;
    if (!canvas || !audio || !audio.duration) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const seconds = (x / rect.width) * audio.duration;
    setAddingAt(Math.round(seconds * 10) / 10);
    setCommentText("");
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return m + ":" + (sec < 10 ? "0" : "") + sec;
  };

  const saveComment = async (audioUrl?: string) => {
    if (addingAt === null || (!commentText.trim() && !audioUrl)) return;
    setSendingComment(true);
    const { data, error } = await supabase.from("submission_comments").insert({
      submission_id: submissionId,
      dj_id: djId,
      timestamp_seconds: addingAt,
      comment_text: commentText.trim() || null,
      audio_url: audioUrl || null,
    }).select().single();
    if (data) setComments(prev => [...prev, data].sort((a, b) => a.timestamp_seconds - b.timestamp_seconds));
    setSendingComment(false);
    setAddingAt(null);
    setCommentText("");
  };

  const handleVoiceFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || addingAt === null) return;
    setSendingComment(true);
    const filename = "comment_" + submissionId + "_" + Date.now() + ".webm";
    const filePath = djId + "/comments/" + filename;
    const { error } = await supabase.storage.from("song-submissions").upload(filePath, file, { contentType: file.type });
    if (error) { setSendingComment(false); return; }
    const { data } = supabase.storage.from("song-submissions").getPublicUrl(filePath);
    await saveComment(data.publicUrl);
    e.target.value = "";
  };

  const deleteComment = async (id: string) => {
    await supabase.from("submission_comments").delete().eq("id", id);
    setComments(prev => prev.filter(c => c.id !== id));
  };

  const generateFeedbackPDF = async () => {
    if (comments.length === 0) return;
    const doc = new jsPDF();
    const pw = doc.internal.pageSize.getWidth();
    const lm = 20;
    let y = 25;

    // Header
    doc.setFillColor(0, 0, 0);
    doc.rect(0, 0, pw, 45, "F");
    doc.setTextColor(0, 151, 167);
    doc.setFontSize(22);
    doc.setFont("helvetica", "bold");
    doc.text("SONG FEEDBACK", lm, y);
    y += 10;
    doc.setFontSize(10);
    doc.setTextColor(180, 180, 180);
    doc.text("Powered by Geaux.fm", lm, y);
    y += 20;

    // Song Info
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text(songTitle, lm, y);
    y += 8;
    doc.setFontSize(12);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 100, 100);
    doc.text("by " + artistName, lm, y);
    y += 12;

    // Divider
    doc.setDrawColor(220, 220, 220);
    doc.line(lm, y, pw - lm, y);
    y += 10;

    // Feedback header
    doc.setTextColor(0, 151, 167);
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text("TIMESTAMPED FEEDBACK (" + comments.length + " notes)", lm, y);
    y += 10;

    // Comments
    comments.forEach((c, i) => {
      if (y > 260) { doc.addPage(); y = 25; }

      // Timestamp badge
      const timeStr = formatTime(c.timestamp_seconds);
      doc.setFillColor(255, 248, 230);
      doc.roundedRect(lm, y - 4, 22, 8, 2, 2, "F");
      doc.setTextColor(180, 130, 0);
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.text(timeStr, lm + 2, y + 2);

      // Comment text
      if (c.comment_text) {
        doc.setTextColor(50, 50, 50);
        doc.setFontSize(10);
        doc.setFont("helvetica", "normal");
        const lines = doc.splitTextToSize(c.comment_text, pw - lm - 50);
        doc.text(lines, lm + 28, y + 2);
        y += Math.max(10, lines.length * 5 + 4);
      }

      // Voice note indicator
      if (c.audio_url) {
        doc.setTextColor(0, 151, 167);
        doc.setFontSize(8);
        doc.text("[Voice note attached - play in app]", lm + 28, y + 2);
        y += 8;
      }

      y += 6;
    });

    // Overall Feedback
    if (overallFeedback) {
      if (y > 240) { doc.addPage(); y = 25; }
      y += 4;
      doc.setDrawColor(220, 220, 220);
      doc.line(lm, y, pw - lm, y);
      y += 10;
      doc.setTextColor(0, 151, 167);
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.text("OVERALL FEEDBACK", lm, y);
      y += 8;
      doc.setTextColor(50, 50, 50);
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      const fbLines = doc.splitTextToSize(overallFeedback, pw - lm * 2);
      doc.text(fbLines, lm, y);
      y += fbLines.length * 5 + 4;
    }

    // Footer
    y += 5;
    if (y > 260) { doc.addPage(); y = 25; }
    doc.setDrawColor(220, 220, 220);
    doc.line(lm, y, pw - lm, y);
    y += 8;
    doc.setTextColor(150, 150, 150);
    doc.setFontSize(8);
    doc.text("Generated " + new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) + " via Geaux.fm", lm, y);

    // Share or download
    const pdfBlob = doc.output("blob");
    const pdfFile = new File([pdfBlob], songTitle + " - Feedback.pdf", { type: "application/pdf" });

    if (navigator.share && navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
      try {
        await navigator.share({ files: [pdfFile], title: songTitle + " - Feedback" });
      } catch (err: any) {
        if (err.name !== "AbortError") doc.save(songTitle + " - Feedback.pdf");
      }
    } else {
      doc.save(songTitle + " - Feedback.pdf");
    }
  };

  return (
    <div className="space-y-2">
      <audio ref={audioRef} src={src} preload="metadata"
        onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
        onEnded={() => { setPlaying(false); setProgress(0); setCurrentTime(0); drawWave(0); }} />

      <div className="flex items-center gap-2">
        <button onClick={togglePlay} className="flex items-center justify-center flex-shrink-0 transition-all" style={{ width: compact ? 32 : 38, height: compact ? 32 : 38, borderRadius: "50%", background: playing ? "rgba(0,151,167,0.25)" : BRAND }}>
          {playing ? (
            <svg width={compact ? 12 : 16} height={compact ? 12 : 16} viewBox="0 0 24 24" fill="white"><rect x="5" y="3" width="5" height="18" rx="1" /><rect x="14" y="3" width="5" height="18" rx="1" /></svg>
          ) : (
            <svg width={compact ? 12 : 16} height={compact ? 12 : 16} viewBox="0 0 24 24" fill="white"><path d="M6 3.5L20 12L6 20.5V3.5Z" /></svg>
          )}
        </button>
        <div className="flex-1 relative" style={{ height: compact ? 32 : 56 }}>
          <canvas ref={canvasRef} onClick={handleCanvasClick} onDoubleClick={handleCanvasDoubleClick}
            className="w-full h-full cursor-pointer" />
        </div>
        {duration > 0 && <span className="tabular-nums flex-shrink-0 text-right" style={{ fontSize: compact ? 9 : 10, color: "#6B7280", width: compact ? 56 : 72 }}>{formatTime(currentTime)}{compact ? "" : " / " + formatTime(duration)}</span>}
      </div>

      {!compact && (
        <>
          {comments.length === 0 && !addingAt && <p className="text-[10px] text-gray-600">Double-tap waveform to leave feedback at a timestamp</p>}

          {addingAt !== null && (
            <div className="p-3 rounded-xl space-y-2" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.1)" }}>
              <p className="text-[10px] text-gray-400">Feedback at <span style={{ color: BRAND }}>{formatTime(addingAt)}</span></p>
              <div className="flex gap-2">
                <input type="text" value={commentText} onChange={e => setCommentText(e.target.value)} placeholder="Type feedback..."
                  className="flex-1 bg-black border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-white/25 transition" />
                <button onClick={() => saveComment()} disabled={!commentText.trim() || sendingComment}
                  className="px-3 py-2 rounded-xl font-black text-[10px] tracking-widest uppercase disabled:opacity-30" style={{ background: "rgba(0,151,167,0.12)", border: "1px solid rgba(0,151,167,0.3)", color: BRAND }}>
                  {sendingComment ? "..." : "Save"}
                </button>
              </div>
              <button onClick={() => setAddingAt(null)} className="text-[10px] text-gray-600">Cancel</button>
            </div>
          )}

          {comments.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <p className="text-[10px] uppercase tracking-widest text-gray-600">Feedback ({comments.length})</p>
                <button onClick={generateFeedbackPDF} className="text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-xl" style={{ background: "rgba(0,151,167,0.1)", border: "1px solid rgba(0,151,167,0.2)", color: BRAND }}>
                  Send Feedback PDF
                </button>
              </div>
              {comments.map(c => (
                <div key={c.id} className="flex items-start gap-2 p-2.5 rounded-xl" style={{ background: "rgba(255,255,255,0.03)" }}>
                  <button onClick={() => {
                    const audio = audioRef.current;
                    if (audio) { audio.currentTime = c.timestamp_seconds; audio.play(); setPlaying(true); }
                  }} className="text-[10px] font-bold px-2 py-1 rounded-lg flex-shrink-0" style={{ background: "rgba(251,191,36,0.12)", color: "#fbbf24" }}>
                    {formatTime(c.timestamp_seconds)}
                  </button>
                  <div className="flex-1 min-w-0">
                    {c.comment_text && <p className="text-xs text-gray-300">{c.comment_text}</p>}
                    {c.audio_url && <audio controls src={c.audio_url} className="w-full h-7 mt-1" style={{ filter: "invert(1)" }} />}
                  </div>
                  <button onClick={() => deleteComment(c.id)} className="text-[10px] text-gray-700 flex-shrink-0">{"\u2715"}</button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

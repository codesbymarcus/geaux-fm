"use client";
import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function PlayingToastProvider() {
  const [toast, setToast] = useState<{ song: string; dj: string } | null>(null);

  useEffect(() => {
    let patronId: string | null = null;

    supabase.auth.getUser().then(({ data }) => {
      if (!data?.user) return;
      patronId = data.user.id;

      const channel = supabase
        .channel("global_playing_toast")
        .on("postgres_changes", {
          event: "UPDATE", schema: "public", table: "song_requests"
        }, async (payload) => {
          const updated = payload.new as any;
          if (updated.status === "playing" && updated.patron_id === patronId) {
            // fetch DJ name
            const { data: dj } = await supabase
              .from("djs")
              .select("stage_name")
              .eq("id", updated.dj_id)
              .single();
            setToast({ song: updated.song_title, dj: dj?.stage_name || "your DJ" });
            setTimeout(() => setToast(null), 10000);
          }
        })
        .subscribe();

      return () => { supabase.removeChannel(channel); };
    });
  }, []);

  if (!toast) return null;

  return (
    <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[9999] px-4 w-full max-w-sm">
      <div className="rounded-2xl px-5 py-4 flex items-center gap-4 shadow-2xl"
        style={{ background: "#00897B", border: "1px solid rgba(255,255,255,0.15)" }}>
        <span className="text-2xl flex-shrink-0">🎵</span>
        <div className="flex-1 min-w-0">
          <p className="text-white font-black text-sm truncate">Your song is playing!</p>
          <p className="text-white/80 text-xs truncate">{toast.song} · {toast.dj}</p>
        </div>
        <button onClick={() => setToast(null)} className="text-white/60 hover:text-white text-lg leading-none flex-shrink-0">×</button>
      </div>
    </div>
  );
}

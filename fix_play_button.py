path = "app/dashboard/page.tsx"

with open(path, "r") as f:
    content = f.read()

old = '''                        <button type="button"
                          onClick={async () => {
                            if (!nowPlaying.trim() || !djId) return;
                            setNowPlayingFocused(false);
                            setNowPlayingResults([]);
                            await supabase.from("djs").update({ now_playing: nowPlaying.trim(), now_playing_art: null }).eq("id", djId);
                          }}
                          disabled={!nowPlaying.trim()}
                          className="px-4 rounded-xl font-black text-xs tracking-widest uppercase text-white transition disabled:opacity-30 flex-shrink-0"
                          style={{ background: BRAND }}>
                          ▶ PLAY
                        </button>'''

new = '''                        <button type="button"
                          onClick={async () => {
                            if (!nowPlaying.trim() || !djId) return;
                            setNowPlayingFocused(false);
                            setNowPlayingResults([]);
                            const text = nowPlaying.trim();
                            let art: string | null = null;
                            try {
                              const res = await fetch("/api/spotify/search?q=" + encodeURIComponent(text) + "&type=track");
                              const data = await res.json();
                              const top = (data?.tracks?.items || [])[0];
                              art = top?.album?.images?.[0]?.url || null;
                            } catch {}
                            await supabase.from("djs").update({ now_playing: text, now_playing_art: art }).eq("id", djId);
                          }}
                          disabled={!nowPlaying.trim()}
                          className="px-4 rounded-xl font-black text-xs tracking-widest uppercase text-white transition disabled:opacity-30 flex-shrink-0"
                          style={{ background: BRAND }}>
                          ▶ PLAY
                        </button>'''

assert old in content, "OLD PLAY BUTTON BLOCK NOT FOUND"
content = content.replace(old, new)

with open(path, "w") as f:
    f.write(content)

print("Patched manual PLAY button to fetch art")
print("---DONE---")

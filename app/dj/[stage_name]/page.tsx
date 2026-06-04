import { supabase } from "../../lib/supabase";

export default async function DJProfilePage({
  params,
}: {
  params: Promise<{ stage_name: string }>;
}) {
  const { stage_name } = await params;
  const decodedStageName = decodeURIComponent(stage_name);

  const { data: dj, error } = await supabase
    .from("djs")
    .select("*")
    .ilike("stage_name", decodedStageName)
    .single();

  if (error || !dj) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center px-6">
        <div className="text-center">
          <p className="text-xs uppercase tracking-widest text-gray-500 mb-4">Sorry</p>
          <h1 className="text-4xl font-light tracking-tight mb-4">DJ not found.</h1>
          <p className="text-gray-400 mb-8">We could not find a DJ called {decodedStageName}</p>
          <a href="/" className="text-white underline hover:no-underline">Back to home</a>
        </div>
      </div>
    );
  }

  const cleanHandle = (handle: string) => handle.replace("@", "");
  const liveText = dj.current_venue ? "Live now at " + dj.current_venue : "Live now";

  const socials = [
    { name: "Instagram", handle: dj.instagram, url: dj.instagram ? "https://instagram.com/" + cleanHandle(dj.instagram) : null, letter: "IG" },
    { name: "TikTok", handle: dj.tiktok, url: dj.tiktok ? "https://tiktok.com/@" + cleanHandle(dj.tiktok) : null, letter: "TT" },
    { name: "SoundCloud", handle: dj.soundcloud, url: dj.soundcloud ? "https://soundcloud.com/" + cleanHandle(dj.soundcloud) : null, letter: "SC" },
    { name: "Spotify", handle: dj.spotify, url: dj.spotify ? "https://open.spotify.com/artist/" + cleanHandle(dj.spotify) : null, letter: "SP" },
    { name: "Facebook", handle: dj.facebook, url: dj.facebook ? "https://facebook.com/" + cleanHandle(dj.facebook) : null, letter: "FB" },
    { name: "YouTube", handle: dj.youtube, url: dj.youtube ? "https://youtube.com/" + cleanHandle(dj.youtube) : null, letter: "YT" },
  ];

  const activeSocials = socials.filter((s) => s.url);

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <header className="border-b border-white/5 px-6 py-4">
        <div className="flex justify-between items-center max-w-4xl mx-auto">
          <a href="/" className="text-sm font-bold tracking-widest">TMD</a>
          <a href="/signin" className="text-xs text-gray-400 hover:text-white">Sign in</a>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-6 py-16">
        <div className="flex justify-center mb-8">
          <div className="w-32 h-32 rounded-full bg-gradient-to-br from-zinc-800 to-zinc-900 border-2 border-zinc-700 flex items-center justify-center">
            <span className="text-4xl font-black text-white/30">{dj.stage_name.charAt(0).toUpperCase()}</span>
          </div>
        </div>

        {dj.is_live ? (
          <div className="flex justify-center mb-6">
            <div className="inline-flex items-center gap-3 px-5 py-2 bg-gradient-to-r from-green-500/20 via-green-400/30 to-green-500/20 border border-green-400/40 rounded-full">
              <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
              <span className="text-xs uppercase tracking-widest text-green-400 font-bold">{liveText}</span>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-2 mb-6">
            <span className="w-2 h-2 bg-gray-600 rounded-full" />
            <span className="text-xs uppercase tracking-widest text-gray-500">Off stage</span>
          </div>
        )}

        <h1 className="text-5xl font-light tracking-tight text-center mb-4">{dj.stage_name}</h1>

        {dj.bio && (
          <p className="text-gray-400 text-center text-lg mb-8 leading-relaxed">{dj.bio}</p>
        )}

        {dj.genres && dj.genres.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2 mb-12">
            {dj.genres.map((genre: string) => (
              <span key={genre} className="text-xs uppercase tracking-widest px-3 py-1 border border-zinc-700 rounded-full text-gray-300">{genre}</span>
            ))}
          </div>
        )}

        {dj.is_live ? (
          <div className="space-y-3">
            <button className="w-full bg-white text-black font-bold tracking-wider text-sm py-5 rounded hover:bg-gray-200 transition">REQUEST A SONG</button>
            <button className="w-full bg-transparent text-white border border-white/30 font-bold tracking-wider text-sm py-5 rounded hover:bg-white/5 transition">SEND A TIP</button>
          </div>
        ) : (
          <div className="text-center">
            <button disabled className="w-full bg-zinc-900 text-gray-500 font-bold tracking-wider text-sm py-5 rounded cursor-not-allowed mb-4">DJ IS OFFLINE</button>
            <p className="text-xs text-gray-500">Come back when {dj.stage_name} is on stage</p>
          </div>
        )}

        {activeSocials.length > 0 && (
          <div className="mt-16 pt-10 border-t border-white/5">
            <p className="text-xs uppercase tracking-widest text-gray-500 text-center mb-6">Follow {dj.stage_name}</p>
            <div className="flex flex-wrap justify-center gap-4">
              {activeSocials.map((social) => (
                <a key={social.name} href={social.url || "#"} target="_blank" rel="noopener noreferrer" title={social.name} className="w-14 h-14 rounded-full border border-zinc-700 hover:border-white hover:bg-white/5 flex items-center justify-center transition">
                  <span className="text-xs font-bold tracking-wider text-gray-300">{social.letter}</span>
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
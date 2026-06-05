import Link from "next/link";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col">
      <header className="border-b border-white/5 px-6 py-4">
        <div className="flex justify-between items-center max-w-6xl mx-auto">
          <span className="text-sm font-bold tracking-widest">TMD</span>
          <span className="text-xs text-gray-500 uppercase tracking-widest">v1.0 — Beta</span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-20">
        <div className="text-center max-w-2xl">
          <p className="text-xs uppercase tracking-widest text-gray-500 mb-8">
            For DJs. For Patrons. For the moment.
          </p>

          <h1 className="text-7xl md:text-8xl font-light tracking-tight leading-none mb-8">
            That&apos;s My<br />
            <span className="font-black">DJ.</span>
          </h1>

          <p className="text-lg text-gray-400 mb-12 leading-relaxed">
            The fastest way to request a song and tip the DJ.<br />
            Built for venues. Made for moments.
          </p>

          <div className="flex flex-col items-center gap-4">
            <Link
              href="/signup"
              className="inline-block bg-white text-black font-bold tracking-wider text-sm px-12 py-4 rounded hover:bg-gray-200 transition"
            >
              ENTER →
            </Link>

            <div className="flex items-center gap-6 text-sm text-gray-400 mt-2">
              <Link href="/signup" className="hover:text-white transition">
                I&apos;m a DJ
              </Link>
              <span className="text-gray-700">·</span>
              <Link href="/dj/djmarcus" className="hover:text-white transition">
                I&apos;m a Patron
              </Link>
            </div>

            <Link
              href="/signin"
              className="text-xs text-gray-500 hover:text-white transition mt-4 uppercase tracking-widest"
            >
              Already have an account? Sign in
            </Link>
          </div>
        </div>
      </main>

      <footer className="border-t border-white/5 px-6 py-6">
        <div className="flex justify-between items-center max-w-6xl mx-auto text-xs text-gray-500">
          <span>© 2026 That&apos;s My DJ</span>
          <div className="flex gap-6">
            <span>DJs</span>
            <span>Venues</span>
            <span>Press</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

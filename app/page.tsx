export default function Home() {
  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col">
      {/* Top nav */}
      <nav className="flex justify-between items-center px-8 py-6 border-b border-white/5">
        <div className="text-sm font-bold tracking-widest">TMD</div>
        <div className="text-xs text-gray-500">v1.0 — Beta</div>
      </nav>

      {/* Hero */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 relative">
        <div className="text-center max-w-2xl">
          <p className="text-sm uppercase tracking-widest text-gray-500 mb-8">
            For DJs. For Patrons. For the Moment.
          </p>
          
          <h1 className="text-6xl md:text-8xl font-light tracking-tight mb-8 leading-none">
            That&apos;s My
            <br />
            <span className="font-black italic">DJ.</span>
          </h1>

          <p className="text-lg text-gray-400 leading-relaxed mb-16">
            The fastest way to request a song and tip the DJ.
            <br />
            Built for venues. Made for moments.
          </p>

          {/* Single CTA */}
          <button className="bg-white text-black px-12 py-4 rounded-none font-bold tracking-wider text-sm hover:bg-gray-200 transition">
            ENTER →
          </button>

          {/* Toggle */}
          <div className="mt-8 flex justify-center gap-6 text-sm text-gray-500">
            <button className="hover:text-white transition">I&apos;m a DJ</button>
            <span>·</span>
            <button className="hover:text-white transition">I&apos;m a Patron</button>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex justify-between items-center px-8 py-6 border-t border-white/5 text-xs text-gray-500">
        <div>© 2026 That&apos;s My DJ</div>
        <div className="flex gap-6">
          <a href="#">DJs</a>
          <a href="#">Venues</a>
          <a href="#">Press</a>
        </div>
      </div>
    </div>
  );
}
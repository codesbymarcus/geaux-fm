path = "app/page.tsx"

with open(path, "r") as f:
    content = f.read()

old = '''          {authedUser ? (
            <div className="flex items-center gap-2">
              <Link href={userRole === "dj" ? "/dashboard" : "/patron-home"} className="flex flex-col items-center gap-0 px-3 py-0.5 rounded-lg transition hover:opacity-80">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                  <polyline points="9 22 9 12 15 12 15 22"/>
                </svg>
                <span className="text-xs font-black" style={{ color: "white" }}>Portal</span>
              </Link>
              <button onClick={async () => { await supabase.auth.signOut(); window.location.href = "/"; }} className="text-xs font-bold tracking-widest uppercase px-3 py-1.5 rounded-full border border-white/20 hover:border-white/60 transition" style={{ color: "#9CA3AF" }}>Sign Out</button>
            </div>
          ) : (
            <>
              <Link href="/signup" className="text-xs font-black tracking-widest uppercase transition" style={{ color: "#0097A7", animation: "pulse-glow 1.5s ease-in-out infinite" }}>Join Now</Link>
              <Link href="/signin" className="text-xs font-bold tracking-widest uppercase px-3 py-1.5 rounded-full border border-white/20 hover:border-white/60 transition">Sign In</Link>
            </>
          )}'''

new = '''          {authedUser ? (
            <div className="flex items-center gap-4">
              <Link href={userRole === "dj" ? "/dashboard" : "/patron-home"} className="text-xs font-black tracking-widest uppercase transition hover:opacity-70" style={{ color: "white" }}>Home</Link>
              <Link href={userRole === "dj" ? "/dashboard" : "/patron-home"} className="text-xs font-black tracking-widest uppercase transition hover:opacity-70" style={{ color: "white" }}>Portal</Link>
              <button onClick={async () => { await supabase.auth.signOut(); window.location.href = "/"; }} className="text-xs font-black tracking-widest uppercase transition hover:opacity-70" style={{ color: "#9CA3AF" }}>Sign Out</button>
            </div>
          ) : (
            <div className="flex items-center gap-4">
              <Link href="/signup" className="text-xs font-black tracking-widest uppercase transition hover:opacity-70" style={{ color: "#0097A7" }}>Join Now</Link>
              <Link href="/signin" className="text-xs font-black tracking-widest uppercase transition hover:opacity-70" style={{ color: "white" }}>Sign In</Link>
            </div>
          )}'''

assert old in content, "OLD HEADER BLOCK NOT FOUND"
content = content.replace(old, new)

with open(path, "w") as f:
    f.write(content)

print("Updated header to uniform text links")
print("---DONE---")

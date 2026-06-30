path = "app/page.tsx"

with open(path, "r") as f:
    content = f.read()

old = '''          {authedUser ? (
            <div className="flex items-center gap-4">
              <Link href={userRole === "dj" ? "/dashboard" : "/patron-home"} className="text-xs font-black tracking-widest uppercase transition hover:opacity-70" style={{ color: "white" }}>Home</Link>
              <Link href={userRole === "dj" ? "/dashboard" : "/patron-home"} className="text-xs font-black tracking-widest uppercase transition hover:opacity-70" style={{ color: "white" }}>Portal</Link>
              <button onClick={async () => { await supabase.auth.signOut(); window.location.href = "/"; }} className="text-xs font-black tracking-widest uppercase transition hover:opacity-70" style={{ color: "#9CA3AF" }}>Sign Out</button>
            </div>'''

new = '''          {authedUser ? (
            <div className="flex items-center gap-4">
              {userRole !== "dj" && <Link href="/patron-home" className="text-xs font-black tracking-widest uppercase transition hover:opacity-70" style={{ color: "white" }}>Home</Link>}
              <Link href={userRole === "dj" ? "/dashboard" : "/patron-home"} className="text-xs font-black tracking-widest uppercase transition hover:opacity-70" style={{ color: "white" }}>Portal</Link>
              <button onClick={async () => { await supabase.auth.signOut(); window.location.href = "/"; }} className="text-xs font-black tracking-widest uppercase transition hover:opacity-70" style={{ color: "#9CA3AF" }}>Sign Out</button>
            </div>'''

assert old in content, "OLD HEADER BLOCK NOT FOUND"
content = content.replace(old, new)

with open(path, "w") as f:
    f.write(content)

print("Fixed: Home hidden for DJs, Portal + Sign Out only")
print("---DONE---")

path = "app/page.tsx"

with open(path, "r") as f:
    content = f.read()

old = '''            <div className="flex items-center gap-4">
              {userRole !== "dj" && <Link href="/patron-home" className="text-xs font-black tracking-widest uppercase transition hover:opacity-70" style={{ color: "white" }}>Home</Link>}
              <Link href={userRole === "dj" ? "/dashboard" : "/patron-dashboard"} className="text-xs font-black tracking-widest uppercase transition hover:opacity-70" style={{ color: "white" }}>Portal</Link>
              <button onClick={async () => { await supabase.auth.signOut(); window.location.href = "/"; }} className="text-xs font-black tracking-widest uppercase transition hover:opacity-70" style={{ color: "#9CA3AF" }}>Sign Out</button>
            </div>'''

new = '''            <div className="flex items-center gap-4">
              {userRole === "dj" && <Link href="/dashboard" className="text-xs font-black tracking-widest uppercase transition hover:opacity-70" style={{ color: "white" }}>Portal</Link>}
              {userRole !== "dj" && <Link href="/patron-home" className="text-xs font-black tracking-widest uppercase transition hover:opacity-70" style={{ color: "white" }}>Home</Link>}
              <button onClick={async () => { await supabase.auth.signOut(); window.location.href = "/"; }} className="text-xs font-black tracking-widest uppercase transition hover:opacity-70" style={{ color: "#9CA3AF" }}>Sign Out</button>
            </div>'''

assert old in content, "OLD NAV BLOCK NOT FOUND"
content = content.replace(old, new)

with open(path, "w") as f:
    f.write(content)

print("Fixed nav: DJs get Portal + Sign Out, Patrons get Home + Sign Out")
print("---DONE---")

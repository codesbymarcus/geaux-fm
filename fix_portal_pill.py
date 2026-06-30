path = "app/patron-home/page.tsx"

with open(path, "r") as f:
    content = f.read()

old = '          <a href="/patron-dashboard" className="text-xs font-black uppercase tracking-widest px-3 py-2 rounded-xl" style={{ background: "rgba(255,255,255,0.06)", color: "#9CA3AF" }}>Portal</a>'
new = '          <a href="/patron-dashboard" className="text-xs font-black uppercase tracking-widest transition hover:opacity-70" style={{ color: "#9CA3AF" }}>My Portal</a>'

assert old in content, "Portal pill not found"
content = content.replace(old, new)

with open(path, "w") as f:
    f.write(content)

print("Removed pill from Portal link")
print("---DONE---")

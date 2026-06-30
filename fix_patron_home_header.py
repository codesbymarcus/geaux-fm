path = "app/patron-home/page.tsx"

with open(path, "r") as f:
    content = f.read()

old = '          <a href="/" className="text-xs font-black uppercase tracking-widest" style={{ color: BRAND }}>GEAUX</a>'
new = '          <a href="/" className="text-xs font-black uppercase tracking-widest" style={{ color: "white" }}>GEAUX<span style={{ color: BRAND }}>.FM</span></a>\n          <a href="/patron-dashboard" className="text-xs font-black uppercase tracking-widest transition hover:opacity-70" style={{ color: "#9CA3AF" }}>Portal</a>'

assert old in content, "GEAUX link not found"
content = content.replace(old, new)

with open(path, "w") as f:
    f.write(content)

print("Updated patron home header: GEAUX white + Portal added")
print("---DONE---")

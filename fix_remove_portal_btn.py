path = "app/patron-home/page.tsx"

with open(path, "r") as f:
    content = f.read()

old = '          <a href="/patron-dashboard" className="text-xs font-black uppercase tracking-widest transition hover:opacity-70" style={{ color: "#9CA3AF" }}>My Portal</a>'
assert old in content, "Portal link not found"
content = content.replace(old, "")

with open(path, "w") as f:
    f.write(content)

print("Removed Portal button from patron home header")
print("---DONE---")

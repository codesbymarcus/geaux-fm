path = "app/page.tsx"

with open(path, "r") as f:
    content = f.read()

old = '''              <Link href="/signup" className="text-xs font-black tracking-widest uppercase transition hover:opacity-70" style={{ color: "#0097A7" }}>Join Now</Link>'''

new = '''              <Link href="/signup" className="text-xs font-black tracking-widest uppercase transition hover:opacity-70" style={{ color: "#0097A7", animation: "pulse-glow 1.5s ease-in-out infinite" }}>Join Now</Link>'''

assert old in content, "OLD JOIN NOW NOT FOUND"
content = content.replace(old, new)

with open(path, "w") as f:
    f.write(content)

print("Restored pulse on Join Now")
print("---DONE---")

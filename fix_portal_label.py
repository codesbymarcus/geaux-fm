files = ["app/patron-home/page.tsx", "app/search/page.tsx"]

old = '<span className="text-xs font-black text-white" style={{ fontSize: "9px", letterSpacing: ".1em" }}>PORTAL</span>'
new = '<span className="text-xs font-black text-white" style={{ fontSize: "9px", letterSpacing: ".1em" }}>MY PORTAL</span>'

for path in files:
    with open(path, "r") as f:
        content = f.read()
    assert old in content, f"OLD BLOCK NOT FOUND in {path}"
    content = content.replace(old, new)
    with open(path, "w") as f:
        f.write(content)
    print(f"Patched {path}")

print("---DONE---")

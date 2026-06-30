path = "app/page.tsx"

with open(path, "r") as f:
    content = f.read()

old = '<span className="text-xs font-black" style={{ color: "white" }}>"Portal"</span>'
new = '<span className="text-xs font-black" style={{ color: "white" }}>Portal</span>'

assert old in content, "OLD PORTAL QUOTES BLOCK NOT FOUND"
content = content.replace(old, new)

with open(path, "w") as f:
    f.write(content)

print("Removed quotes around Portal")
print("---DONE---")

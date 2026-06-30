path = "app/patron-dashboard/page.tsx"

with open(path, "r") as f:
    content = f.read()

old = '          <a href="/" className="text-xs font-bold text-gray-600 hover:text-white transition">← Home</a>'
new = '          <a href="/" className="text-xs font-bold text-gray-600 hover:text-white transition">Home</a>'

assert old in content, "Arrow Home link not found"
content = content.replace(old, new)

with open(path, "w") as f:
    f.write(content)

print("Removed arrow from Home link on patron portal")
print("---DONE---")

path = "app/patron-home/page.tsx"

with open(path, "r") as f:
    content = f.read()

old = '          <p className="text-2xl font-black">{displayName} 👋</p>'
new = '          <p className="text-2xl font-black">{displayName}</p>'
assert old in content, "Greeting line not found"
content = content.replace(old, new)
print("Removed wave emoji from greeting")

with open(path, "w") as f:
    f.write(content)

print("---DONE---")

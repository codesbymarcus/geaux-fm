path = "app/patron-home/page.tsx"

with open(path, "r") as f:
    content = f.read()

old = '          <p className="text-sm text-gray-500">{greeting},</p>\n'
assert old in content, "Greeting render line not found"
content = content.replace(old, "")
print("Removed greeting text")

with open(path, "w") as f:
    f.write(content)

print("---DONE---")

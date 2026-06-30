path = "app/page.tsx"

with open(path, "r") as f:
    content = f.read()

old = '''                <p className="text-sm font-bold mb-1">Find your DJ</p>
                <p className="text-xs text-gray-500 mb-4">Search by name, venue, or city</p>'''

new = '''                <p className="text-sm font-bold mb-1">No DJs nearby — find yours</p>
                <p className="text-xs text-gray-500 mb-4">Search by name, venue, or city</p>'''

assert old in content, "OLD EMPTY STATE COPY NOT FOUND"
content = content.replace(old, new)

with open(path, "w") as f:
    f.write(content)

print("Updated empty state copy")
print("---DONE---")

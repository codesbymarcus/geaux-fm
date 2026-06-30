path = "app/patron-home/page.tsx"

with open(path, "r") as f:
    content = f.read()

# Tone down Live Right Now — smaller, no big red emoji, subtle live indicator
old1 = '            <p className="font-black text-white">🔴 Live Right Now</p>'
new1 = '            <p className="text-xs uppercase tracking-widest text-gray-500 flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse inline-block" />Live Now</p>'
assert old1 in content, "Live Right Now heading not found"
content = content.replace(old1, new1)
print("Toned down Live Right Now heading")

# Remove star emoji from Your Favorites
old2 = '            <p className="font-black text-white">⭐ Your Favorites</p>'
new2 = '            <p className="text-xs uppercase tracking-widest text-gray-500">Your Favorites</p>'
assert old2 in content, "Your Favorites heading not found"
content = content.replace(old2, new2)
print("Removed star emoji from Your Favorites")

with open(path, "w") as f:
    f.write(content)

print("---DONE---")

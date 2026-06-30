path = "app/dj/[stage_name]/SpinningRecord.tsx"

with open(path, "r") as f:
    content = f.read()

old = '            "Now Playing"'
new = '            Now Playing'

assert old in content, "NOW PLAYING quotes not found"
content = content.replace(old, new)

with open(path, "w") as f:
    f.write(content)

print("Removed quotes from Now Playing")
print("---DONE---")

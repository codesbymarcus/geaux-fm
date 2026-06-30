path = "app/page.tsx"

with open(path, "r") as f:
    content = f.read()

old = '''        .select("id, stage_name, url_slug, is_live, current_venue, latitude, longitude, avatar_url, now_playing")
        .eq("is_live", true)
        .or(filter)'''

new = '''        .select("id, stage_name, url_slug, is_live, current_venue, latitude, longitude, avatar_url, now_playing")
        .or(filter)'''

assert old in content, "Landing search query not found"
content = content.replace(old, new)
print("Removed is_live filter from landing page search")

with open(path, "w") as f:
    f.write(content)

print("---DONE---")

path = "app/search/page.tsx"

with open(path, "r") as f:
    content = f.read()

# Add url_slug to search fields and bump limit
old = '''      const { data } = await q.or(
        "stage_name.ilike.%" + query + "%,current_venue.ilike.%" + query + "%"
      ).limit(20);'''
new = '''      const { data } = await q.or(
        "stage_name.ilike.%" + query + "%,current_venue.ilike.%" + query + "%,url_slug.ilike.%" + query + "%"
      ).limit(50);'''
assert old in content, "Search query not found"
content = content.replace(old, new)
print("Added url_slug to search, bumped limit to 50")

# Also update section heading to just "DJs" since it's no longer just live
old2 = '            {filter === "live" ? "Live Right Now" : "Live DJs"}'
new2 = '            {filter === "live" ? "Live Right Now" : "All DJs"}'
assert old2 in content, "Section heading not found"
content = content.replace(old2, new2)
print("Updated section heading to All DJs")

with open(path, "w") as f:
    f.write(content)

print("---DONE---")

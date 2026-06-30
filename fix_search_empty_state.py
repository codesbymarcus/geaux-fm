path = "app/search/page.tsx"

with open(path, "r") as f:
    content = f.read()

# Only show results when query is typed
old = '  const displayList = query.trim() ? results : (filter === "live" ? featured : featured);'
new = '  const displayList = query.trim() ? results : [];'
assert old in content, "displayList line not found"
content = content.replace(old, new)
print("Search only populates on typing")

# Remove the "All DJs" pre-populated section shown before typing
old2 = '        {!query.trim() && featured.length > 0 && ('
new2 = '        {false && featured.length > 0 && ('
assert old2 in content, "Featured section not found"
content = content.replace(old2, new2)
print("Removed pre-populated DJ list")

with open(path, "w") as f:
    f.write(content)

print("---DONE---")

path = "app/dashboard/page.tsx"

with open(path, "r") as f:
    content = f.read()

count = content.count("godj.app")
content = content.replace("godj.app", "geaux.fm")

with open(path, "w") as f:
    f.write(content)

print(f"Replaced {count} occurrences of godj.app with geaux.fm")
print("---DONE---")

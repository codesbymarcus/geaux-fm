import json

with open("package.json", "r") as f:
    pkg = json.load(f)

pkg["version"] = "0.2.0"

with open("package.json", "w") as f:
    json.dump(pkg, f, indent=2)

print("Bumped version to 0.2.0")
print("---DONE---")

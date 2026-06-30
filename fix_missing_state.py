path = "app/dashboard/page.tsx"

with open(path, "r") as f:
    content = f.read()

old = '  const [stripeBalance, setStripeBalance] = useState<{available:number; pending:number} | null>(null);'
assert old in content, "stripeBalance state anchor not found"
new = old + '\n  const [showLiveDurationModal, setShowLiveDurationModal] = useState(false);\n  const [customHours, setCustomHours] = useState("");'
content = content.replace(old, new, 1)

with open(path, "w") as f:
    f.write(content)

print("Added missing state declarations")
print("---DONE---")

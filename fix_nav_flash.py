path = "app/page.tsx"

with open(path, "r") as f:
    content = f.read()

# Add authLoading state near authedUser state
old = '  const [authedUser, setAuthedUser] = useState<any>(null);\n  const [userRole, setUserRole] = useState<"dj" | "patron" | null>(null);'
assert old in content, "authedUser state not found"
new = '  const [authedUser, setAuthedUser] = useState<any>(null);\n  const [userRole, setUserRole] = useState<"dj" | "patron" | null>(null);\n  const [authLoading, setAuthLoading] = useState(true);'
content = content.replace(old, new, 1)
print("Added authLoading state")

# Set authLoading to false after auth check completes
old2 = '      if (!user) return;\n      setAuthedUser(user);\n      const { data: dj } = await supabase.from("djs").select("id").eq("id", user.id).single();\n      if (dj) { setUserRole("dj"); return; }\n      const { data: patron } = await supabase.from("patrons").select("id").eq("id", user.id).single();\n      if (patron) setUserRole("patron");\n    });'
assert old2 in content, "auth check block not found"
new2 = '      if (!user) { setAuthLoading(false); return; }\n      setAuthedUser(user);\n      const { data: dj } = await supabase.from("djs").select("id").eq("id", user.id).single();\n      if (dj) { setUserRole("dj"); setAuthLoading(false); return; }\n      const { data: patron } = await supabase.from("patrons").select("id").eq("id", user.id).single();\n      if (patron) setUserRole("patron");\n      setAuthLoading(false);\n    });'
content = content.replace(old2, new2, 1)
print("Added setAuthLoading(false) after auth check")

# Hide nav until auth is resolved
old3 = '        <div className="flex items-center gap-2">\n          {authedUser ? ('
assert old3 in content, "nav div not found"
new3 = '        <div className="flex items-center gap-2">\n          {authLoading ? null : authedUser ? ('
content = content.replace(old3, new3, 1)
print("Nav hidden during auth load")

with open(path, "w") as f:
    f.write(content)

print("---DONE---")

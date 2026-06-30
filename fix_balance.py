path = "app/dashboard/page.tsx"

with open(path, "r") as f:
    content = f.read()

# 1. Add state for stripeBalance near djId state
old_state = '  const [chartRange, setChartRange] = useState<"7d"|"30d"|"ytd"|"1y"|"5y">("7d");'
assert old_state in content, "chartRange state line not found"
new_state = old_state + '\n  const [stripeBalance, setStripeBalance] = useState<{available:number; pending:number} | null>(null);'
content = content.replace(old_state, new_state, 1)
print("Added stripeBalance state")

# 2. Add a useEffect to fetch the balance whenever djId is set
old_effect_anchor = '''  useEffect(() => {
    if (!djId) return;
    const channel = supabase.channel("song_requests_realtime")'''
assert old_effect_anchor in content, "Realtime effect anchor not found"
new_effect = '''  useEffect(() => {
    if (!djId) return;
    async function loadBalance() {
      try {
        const res = await fetch("/api/stripe/balance", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ djId }),
        });
        if (res.ok) {
          const data = await res.json();
          setStripeBalance({ available: data.available, pending: data.pending });
        }
      } catch {}
    }
    loadBalance();
  }, [djId]);

  useEffect(() => {
    if (!djId) return;
    const channel = supabase.channel("song_requests_realtime")'''
content = content.replace(old_effect_anchor, new_effect, 1)
print("Added balance fetch effect")

# 3. Update the Hero section to show available balance first, Total Earned second
old_hero = '''            {/* Hero */}
            <div>
              <p className="text-xs uppercase tracking-widest text-gray-600 mb-1">Total Earned</p>
              <p className="text-5xl font-black text-white mb-1">${totalDollars.toFixed(2)}</p>
              <p className="text-sm font-black" style={{ color: isUp ? BRAND : "#f87171" }}>
                {isUp ? "+" : ""}{change.toFixed(2)} ({changePct}%) · {chartRange.toUpperCase()}
              </p>
            </div>'''
assert old_hero in content, "Hero block not found"
new_hero = '''            {/* Hero */}
            <div>
              <p className="text-xs uppercase tracking-widest text-gray-600 mb-1">Available Balance</p>
              <p className="text-5xl font-black text-white mb-1">
                ${stripeBalance ? (stripeBalance.available / 100).toFixed(2) : "0.00"}
              </p>
              {stripeBalance && stripeBalance.pending > 0 && (
                <p className="text-xs text-gray-600 mb-2">
                  + ${(stripeBalance.pending / 100).toFixed(2)} pending
                </p>
              )}
              <p className="text-xs uppercase tracking-widest text-gray-600 mb-1 mt-4">Total Earned</p>
              <p className="text-2xl font-black text-white mb-1">${totalDollars.toFixed(2)}</p>
              <p className="text-sm font-black" style={{ color: isUp ? BRAND : "#f87171" }}>
                {isUp ? "+" : ""}{change.toFixed(2)} ({changePct}%) · {chartRange.toUpperCase()}
              </p>
            </div>'''
content = content.replace(old_hero, new_hero, 1)
print("Patched Hero section")

with open(path, "w") as f:
    f.write(content)

print("---DONE---")

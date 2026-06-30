path = "app/dashboard/page.tsx"

with open(path, "r") as f:
    content = f.read()

old_state = '  const [stripeBalance, setStripeBalance] = useState<{available:number; pending:number} | null>(null);'
assert old_state in content, "stripeBalance state anchor not found"
new_state = old_state + '\n  const [showLiveDurationModal, setShowLiveDurationModal] = useState(false);\n  const [customHours, setCustomHours] = useState("");'
content = content.replace(old_state, new_state, 1)
print("Added duration modal state")

old_handler = '''  const handleToggleLive = async () => {
    const goingLive = !isLive;
    setIsLive(goingLive);

    const updatePayload: Record<string, unknown> = { is_live: goingLive };
    if (goingLive) { updatePayload.went_live_at = new Date().toISOString(); }
    if (!goingLive) { updatePayload.now_playing = ""; updatePayload.now_playing_art = null; updatePayload.went_live_at = null; }

    // Save is_live immediately. No automatic GPS capture — venue text is what patrons see,
    // and we don't want to leak a DJ's literal real-world location (e.g. their home) just
    // because they toggled live from somewhere other than the actual venue. 
    if (djId) await supabase.from("djs").update(updatePayload).eq("id", djId);
  };'''

new_handler = '''  const handleToggleLive = async () => {
    if (!isLive) {
      setShowLiveDurationModal(true);
      return;
    }
    setIsLive(false);
    const updatePayload: Record<string, unknown> = {
      is_live: false, now_playing: "", now_playing_art: null, went_live_at: null, live_until: null,
    };
    if (djId) await supabase.from("djs").update(updatePayload).eq("id", djId);
  };

  const confirmGoLive = async (hours: number) => {
    setShowLiveDurationModal(false);
    setIsLive(true);
    const now = new Date();
    const liveUntil = new Date(now.getTime() + hours * 60 * 60 * 1000);
    const updatePayload: Record<string, unknown> = {
      is_live: true,
      went_live_at: now.toISOString(),
      live_until: liveUntil.toISOString(),
    };
    if (djId) await supabase.from("djs").update(updatePayload).eq("id", djId);
  };'''

assert old_handler in content, "OLD handleToggleLive BLOCK NOT FOUND"
content = content.replace(old_handler, new_handler)
print("Patched handleToggleLive + added confirmGoLive")

old_geo_ui = '''              {isLive && (
                <div className="text-xs mb-4">
                  {geoStatus === "requesting" && <p className="text-yellow-400">Getting your location...</p>}
                  {geoStatus === "granted" && <p style={{ color: BRAND }}>● Location ON · Patrons nearby can find you</p>}
                  {geoStatus === "denied" && <p className="text-gray-500">Location OFF · Patrons need your direct link</p>}
                </div>
              )}'''
assert old_geo_ui in content, "OLD geo status UI block not found"
content = content.replace(old_geo_ui, "")
print("Removed stale geo status UI")

old_button_block = '''                <button onClick={handleToggleLive} className="relative w-14 h-7 rounded-full transition flex-shrink-0" style={{ background: isLive ? BRAND : "#27272a" }}>
                  <span className={"absolute top-1 w-5 h-5 rounded-full bg-white transition-all " + (isLive ? "left-8" : "left-1")} />
                </button>
              </div>'''
assert old_button_block in content, "OLD toggle button block not found"
new_button_block = '''                <button onClick={handleToggleLive} className="relative w-14 h-7 rounded-full transition flex-shrink-0" style={{ background: isLive ? BRAND : "#27272a" }}>
                  <span className={"absolute top-1 w-5 h-5 rounded-full bg-white transition-all " + (isLive ? "left-8" : "left-1")} />
                </button>
              </div>

              {showLiveDurationModal && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" style={{ background: "rgba(0,0,0,0.7)" }} onClick={() => setShowLiveDurationModal(false)}>
                  <div className="w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-5" style={{ background: "#111", border: "1px solid rgba(255,255,255,0.1)" }} onClick={(e) => e.stopPropagation()}>
                    <p className="text-sm font-black text-white mb-1">How long are you live for?</p>
                    <p className="text-xs text-gray-500 mb-4">We will automatically take you offline after this so patrons never see a stale session.</p>
                    <div className="grid grid-cols-3 gap-2 mb-3">
                      {[2,4,6,8,10].map((h) => (
                        <button key={h} onClick={() => confirmGoLive(h)}
                          className={"py-3 rounded-xl font-black text-sm transition " + (h === 6 ? "ring-1" : "")}
                          style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: "white" }}>
                          {h}h
                        </button>
                      ))}
                      <div className="flex items-center gap-1">
                        <input type="number" min={1} max={24} value={customHours} onChange={(e) => setCustomHours(e.target.value)} placeholder="Custom"
                          className="w-full bg-black border border-white/10 rounded-xl px-2 py-3 text-sm text-center focus:outline-none focus:border-white/25 transition" />
                      </div>
                    </div>
                    {customHours && Number(customHours) > 0 && (
                      <button onClick={() => confirmGoLive(Number(customHours))}
                        className="w-full py-3 rounded-xl font-black text-xs tracking-widest uppercase text-white transition mb-2"
                        style={{ background: BRAND }}>
                        Go Live for {customHours}h
                      </button>
                    )}
                    <button onClick={() => setShowLiveDurationModal(false)} className="w-full py-2 text-center text-xs text-gray-500 hover:text-gray-300 transition">
                      Cancel
                    </button>
                  </div>
                </div>
              )}'''
content = content.replace(old_button_block, new_button_block)
print("Added live duration picker modal")

with open(path, "w") as f:
    f.write(content)

print("---DONE---")

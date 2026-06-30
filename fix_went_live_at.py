path = "app/dashboard/page.tsx"

with open(path, "r") as f:
    content = f.read()

old = '''    const updatePayload: Record<string, unknown> = { is_live: goingLive };
    if (!goingLive) { updatePayload.now_playing = ""; updatePayload.now_playing_art = null; }

    // Save is_live immediately. No automatic GPS capture — venue text is what patrons see,
    // and we don't want to leak a DJ's literal real-world location (e.g. their home) just
    // because they toggled live from somewhere other than the actual venue.
    if (djId) await supabase.from("djs").update(updatePayload).eq("id", djId);'''

new = '''    const updatePayload: Record<string, unknown> = { is_live: goingLive };
    if (goingLive) { updatePayload.went_live_at = new Date().toISOString(); }
    if (!goingLive) { updatePayload.now_playing = ""; updatePayload.now_playing_art = null; updatePayload.went_live_at = null; }

    // Save is_live immediately. No automatic GPS capture — venue text is what patrons see,
    // and we don't want to leak a DJ's literal real-world location (e.g. their home) just
    // because they toggled live from somewhere other than the actual venue.
    if (djId) await supabase.from("djs").update(updatePayload).eq("id", djId);'''

assert old in content, "OLD handleToggleLive BLOCK NOT FOUND"
content = content.replace(old, new)

with open(path, "w") as f:
    f.write(content)

print("Patched toggle to stamp went_live_at")
print("---DONE---")

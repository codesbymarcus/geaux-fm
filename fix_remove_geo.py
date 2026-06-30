path = "app/dashboard/page.tsx"

with open(path, "r") as f:
    content = f.read()

old = '''  const handleToggleLive = async () => {
    const goingLive = !isLive;
    setIsLive(goingLive);

    const updatePayload: Record<string, unknown> = { is_live: goingLive };
    if (!goingLive) { updatePayload.now_playing = ""; updatePayload.now_playing_art = null; }

    if (goingLive && navigator.geolocation) {
      setGeoStatus("requesting");
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          setLatitude(pos.coords.latitude); setLongitude(pos.coords.longitude); setGeoStatus("granted");
          if (djId) await supabase.from("djs").update({ ...updatePayload, latitude: pos.coords.latitude, longitude: pos.coords.longitude, location_updated_at: new Date().toISOString() }).eq("id", djId);
        },
        async () => {
          setGeoStatus("denied");
          if (djId) await supabase.from("djs").update(updatePayload).eq("id", djId);
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
      );
    } else {
      setGeoStatus("none");
      if (djId) await supabase.from("djs").update(updatePayload).eq("id", djId);
    }
  };'''

new = '''  const handleToggleLive = async () => {
    const goingLive = !isLive;
    setIsLive(goingLive);

    const updatePayload: Record<string, unknown> = { is_live: goingLive };
    if (!goingLive) { updatePayload.now_playing = ""; updatePayload.now_playing_art = null; }

    // Save is_live immediately. No automatic GPS capture — venue text is what patrons see,
    // and we don't want to leak a DJ's literal real-world location (e.g. their home) just
    // because they toggled live from somewhere other than the actual venue.
    if (djId) await supabase.from("djs").update(updatePayload).eq("id", djId);
  };'''

assert old in content, "OLD handleToggleLive BLOCK NOT FOUND"
content = content.replace(old, new)

with open(path, "w") as f:
    f.write(content)

print("Removed automatic GPS capture from live toggle")
print("---DONE---")

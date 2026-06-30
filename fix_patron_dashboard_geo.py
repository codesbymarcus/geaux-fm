path = "app/patron-dashboard/page.tsx"

with open(path, "r") as f:
    content = f.read()

old = '''      const { data: djData } = await supabase.from("djs").select("id,stage_name,url_slug,current_venue,avatar_url,now_playing,latitude,longitude").eq("is_live", true).limit(50);
      if (djData) {
        try {
          const pos = await new Promise<GeolocationPosition>((res, rej) =>
            navigator.geolocation.getCurrentPosition(res, rej, { timeout: 5000 })
          );
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          const haversine = (lat1: number, lon1: number, lat2: number, lon2: number) => {
            const R = 6371;
            const dLat = (lat2 - lat1) * Math.PI / 180;
            const dLon = (lon2 - lon1) * Math.PI / 180;
            const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)**2;
            return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
          };
          const sorted = [...djData].sort((a, b) => {
            const da = a.latitude && a.longitude ? haversine(lat, lng, a.latitude, a.longitude) : 99999;
            const db = b.latitude && b.longitude ? haversine(lat, lng, b.latitude, b.longitude) : 99999;
            return da - db;
          });
          setLiveDJs(sorted);
        } catch {
          setLiveDJs(djData);
        }
      }'''

new = '''      const { data: djData } = await supabase.from("djs").select("id,stage_name,url_slug,current_venue,avatar_url,now_playing,latitude,longitude").eq("is_live", true).limit(50);
      if (djData) {
        // Set live DJs immediately without waiting on geolocation
        setLiveDJs(djData);
      }'''

assert old in content, "OLD GEO BLOCK NOT FOUND"
content = content.replace(old, new)

with open(path, "w") as f:
    f.write(content)

print("Fixed patron dashboard geolocation blocking load")
print("---DONE---")

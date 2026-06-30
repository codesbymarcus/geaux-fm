path = "app/search/page.tsx"

with open(path, "r") as f:
    content = f.read()

# 1. Remove is_live filter on initial load, sort live DJs first
old1 = '''    supabase.from("djs").select("id,stage_name,url_slug,avatar_url,current_venue,now_playing,is_live,genres")
      .eq("is_live", true).limit(20)
      .then(({ data }) => { if (data) setFeatured(data); });'''
new1 = '''    supabase.from("djs").select("id,stage_name,url_slug,avatar_url,current_venue,now_playing,is_live,genres")
      .limit(50)
      .then(({ data }) => { if (data) setFeatured([...data].sort((a,b) => (b.is_live ? 1 : 0) - (a.is_live ? 1 : 0))); });'''
assert old1 in content, "Featured load block not found"
content = content.replace(old1, new1)
print("Removed is_live filter on initial load")

# 2. Show "Off Stage" badge when not live, "Live at venue" when live
old2 = '''                <p className="font-black text-white truncate">{dj.stage_name}</p>
                {dj.current_venue && <p className="text-xs text-gray-500 truncate">{dj.is_live ? "Live at " : ""}{dj.current_venue}</p>}'''
new2 = '''                <div className="flex items-center gap-2">
                  <p className="font-black text-white truncate">{dj.stage_name}</p>
                  {dj.is_live
                    ? <span className="text-xs font-black flex-shrink-0" style={{ color: "#ef4444" }}>● LIVE</span>
                    : <span className="text-xs text-gray-600 flex-shrink-0">Off Stage</span>}
                </div>
                {dj.current_venue && <p className="text-xs text-gray-500 truncate">{dj.is_live ? "Live at " : ""}{dj.current_venue}</p>}'''
assert old2 in content, "DJ name/venue block not found"
content = content.replace(old2, new2)
print("Added Live/Off Stage indicator to DJ cards")

with open(path, "w") as f:
    f.write(content)

print("---DONE---")

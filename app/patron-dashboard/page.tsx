"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import RequestModal from "../components/RequestModal";
import TipModal from "../dj/[stage_name]/TipModal";

const BRAND = "#0097A7";

type SongRequest = {
  id: string;
  song_title: string;
  artist: string | null;
  status: string;
  created_at: string;
  tip_amount?: number;
  dj_id: string;
  djs?: { stage_name: string; url_slug: string; avatar_url?: string | null };
};

type PatronProfile = {
  id: string;
  display_name: string | null;
  username: string | null;
  avatar_color: string;
  created_at: string;
};

type LiveDJ = {
  id: string;
  stage_name: string;
  url_slug: string;
  current_venue: string | null;
  avatar_url: string | null;
  now_playing: string | null;
  latitude: number | null;
  longitude: number | null;
};

const BADGES = [
  { label: "NEWCOMER", min: 0, max: 4, color: "#6B7280", next: 5 },
  { label: "REGULAR", min: 5, max: 19, color: BRAND, next: 20 },
  { label: "VIP", min: 20, max: 49, color: "#C084FC", next: 50 },
  { label: "LEGEND", min: 50, max: Infinity, color: "#FFD700", next: null },
];

export default function PatronDashboard() {
  const [loading, setLoading] = useState(true);
  const [patron, setPatron] = useState<PatronProfile | null>(null);
  const [requests, setRequests] = useState<SongRequest[]>([]);
  const [playingToast, setPlayingToast] = useState<{ song: string; dj: string } | null>(null);
  const [requestFilter, setRequestFilter] = useState<"all" | "pending" | "played" | "declined">("all");
  const [requestDateFrom, setRequestDateFrom] = useState("");
  const [requestDateTo, setRequestDateTo] = useState("");
  const [liveDJs, setLiveDJs] = useState<LiveDJ[]>([]);
  const [displayName, setDisplayName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [activeTab, setActiveTab] = useState<"activity" | "bookings" | "gifts" | "explore" | "settings">("activity");
  const [patronBookings, setPatronBookings] = useState<any[]>([]);
  const [confirmModal, setConfirmModal] = useState<{ message: string; onConfirm: () => void } | null>(null);
  const [bookingSearch, setBookingSearch] = useState("");
  const [globeLoaded, setGlobeLoaded] = useState(false);
  const [djSearch, setDjSearch] = useState("");
  const [activeDJ, setActiveDJ] = useState<{ id: string; name: string; slug: string } | null>(null);
  const [modalType, setModalType] = useState<"request" | "tip" | null>(null);
  const [sendingReceipt, setSendingReceipt] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 10;
  const [receiptMessage, setReceiptMessage] = useState("");
  const [receiptMonth, setReceiptMonth] = useState(() => {
    const now = new Date();
    return now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
  });
  const [favorites, setFavorites] = useState<{ name: string; slug: string; avatar?: string }[]>([]);

  useEffect(() => {
    async function loadProfile() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { window.location.href = "/signin"; return; }
      // Check if user is actually a patron
      const { data: patronCheck } = await supabase.from("patrons").select("id").eq("id", user.id).single();
      if (!patronCheck) { window.location.href = "/dashboard"; return; }

      const { data: patronData } = await supabase.from("patrons").select("*").eq("id", user.id).single();
      if (patronData) { setPatron(patronData); setDisplayName(patronData.display_name || ""); }

      const { data: reqData } = await supabase
        .from("song_requests").select("*, djs(stage_name, url_slug, avatar_url)")
        .eq("patron_id", user.id).order("created_at", { ascending: false }).limit(100);
      if (reqData) setRequests(reqData);

      const { data: djData } = await supabase.from("djs").select("id,stage_name,url_slug,current_venue,avatar_url,now_playing,latitude,longitude").eq("is_live", true).limit(50);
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
      }

      const patronEmail = user.email;
      if (patronEmail) {
        const { data: bookingData } = await supabase.from("booking_requests").select("*, djs(stage_name, url_slug)").eq("contact_email", patronEmail).order("created_at", { ascending: false });
        if (bookingData) setPatronBookings(bookingData);
      }

      const { data: favData } = await supabase.from("patron_favorites").select("djs(stage_name,url_slug,avatar_url)").eq("patron_id", user.id);
      if (favData) {
        setFavorites(favData.map((f: any) => ({ name: f.djs?.stage_name, slug: f.djs?.url_slug, avatar: f.djs?.avatar_url || undefined })).filter((f: any) => f.name));
      }

      setLoading(false);
    }
    loadProfile();
  }, []);

  useEffect(() => {
    if (!patron) return;
    const patronId = patron.id;
    const channel = supabase
      .channel("patron_requests_realtime")
      .on("postgres_changes", {
        event: "UPDATE", schema: "public", table: "song_requests"
      }, (payload) => {
        const updated = payload.new as SongRequest;
        setRequests(prev => {
          const existing = prev.find(r => r.id === updated.id);
          if (updated.status === "playing" && existing && existing.status !== "playing") {
            setPlayingToast({ song: existing.song_title, dj: existing.djs?.stage_name || "your DJ" });
            setTimeout(() => setPlayingToast(null), 6000);
          }
          return prev.map(r => r.id === updated.id ? { ...r, status: updated.status } : r);
        });
      })
      .subscribe();
    const poll = setInterval(async () => {
      const { data } = await supabase
        .from("song_requests")
        .select("*, djs(stage_name, url_slug, avatar_url)")
        .eq("patron_id", patronId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (data) setRequests(data);
      // Also refresh live DJs
      const { data: djData } = await supabase.from("djs").select("id,stage_name,url_slug,current_venue,avatar_url,now_playing,latitude,longitude").eq("is_live", true).limit(50);
      if (djData) setLiveDJs(djData);
    }, 2000);
    const bookingsChannel = supabase
      .channel("patron_bookings_realtime")
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "booking_requests" }, (payload) => {
        const updated = payload.new as any;
        setPatronBookings(prev => prev.map(b => b.id === updated.id ? { ...b, ...updated } : b));
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); supabase.removeChannel(bookingsChannel); clearInterval(poll); };
  }, [patron]);

  useEffect(() => {
    if (!globeLoaded || activeTab !== "explore") return;
    const timer = setTimeout(() => {
      const script1 = document.createElement("script");
      script1.src = "https://cdnjs.cloudflare.com/ajax/libs/d3/7.8.5/d3.min.js";
      script1.onload = () => {
        const script2 = document.createElement("script");
        script2.src = "https://cdnjs.cloudflare.com/ajax/libs/topojson/3.0.2/topojson.min.js";
        script2.onload = () => initGlobe();
        document.head.appendChild(script2);
      };
      document.head.appendChild(script1);
    }, 100);
    return () => clearTimeout(timer);
  }, [globeLoaded, activeTab]);

  function initGlobe() {
    const C = document.getElementById("tmd-globe") as HTMLCanvasElement;
    if (!C) return;
    const ctx = C.getContext("2d");
    if (!ctx) return;
    const W=340,H=340,CX=W/2,CY=H/2;
    let R=130, rotX=0.3, rotY=-0.5, drag=false, lx=0, ly=0, vx=0, vy=0, lastInteract=Date.now();
    let geoFeatures: any[] = [];
    const djPins = liveDJs.filter(dj => dj.latitude && dj.longitude);

    const CONTINENTS = [{name:"N. America",lat:40,lon:-100},{name:"S. America",lat:-15,lon:-60},{name:"Europe",lat:50,lon:15},{name:"Africa",lat:5,lon:20},{name:"Asia",lat:35,lon:90},{name:"Australia",lat:-25,lon:134}];

    function ll3(lat: number, lon: number){const phi=(90-lat)*Math.PI/180,th=(lon+180)*Math.PI/180;return{x:-Math.sin(phi)*Math.cos(th),y:Math.cos(phi),z:Math.sin(phi)*Math.sin(th)};}
    function rotP(p: any){let{x,y,z}=p;let y2=y*Math.cos(rotX)-z*Math.sin(rotX),z2=y*Math.sin(rotX)+z*Math.cos(rotX);let x2=x*Math.cos(rotY)+z2*Math.sin(rotY),z3=-x*Math.sin(rotY)+z2*Math.cos(rotY);return{x:x2,y:y2,z:z3};}
    function prj(p: any){return{x:CX+p.x*R,y:CY-p.y*R,v:p.z>-0.02};}

    function draw(){
      if (!ctx) return;
      ctx.clearRect(0,0,W,H);
      ctx.save();ctx.beginPath();ctx.arc(CX,CY,R,0,Math.PI*2);ctx.clip();
      ctx.fillStyle="#0d1117";ctx.fillRect(0,0,W,H);
      ctx.strokeStyle="rgba(0,137,123,0.05)";ctx.lineWidth=0.5;
      [-60,-30,0,30,60].forEach((lat: number)=>{ctx.beginPath();let mv=true;for(let lo=-180;lo<=180;lo+=4){const p=rotP(ll3(lat,lo)),s=prj(p);if(s.v){if(mv){ctx.moveTo(s.x,s.y);mv=false;}else ctx.lineTo(s.x,s.y);}else mv=true;}ctx.stroke();});
      [-120,-60,0,60,120].forEach((lon: number)=>{ctx.beginPath();let mv=true;for(let la=-90;la<=90;la+=4){const p=rotP(ll3(la,lon)),s=prj(p);if(s.v){if(mv){ctx.moveTo(s.x,s.y);mv=false;}else ctx.lineTo(s.x,s.y);}else mv=true;}ctx.stroke();});
      geoFeatures.forEach((geo: any)=>{
        if(!geo.geometry)return;
        const polys=geo.geometry.type==="Polygon"?[geo.geometry.coordinates]:geo.geometry.type==="MultiPolygon"?geo.geometry.coordinates:[];
        polys.forEach((poly: any)=>{poly.forEach((ring: any)=>{ctx.beginPath();let mv=true;ring.forEach(([lon,lat]: number[])=>{const p=rotP(ll3(lat,lon)),s=prj(p);if(s.v){if(mv){ctx.moveTo(s.x,s.y);mv=false;}else ctx.lineTo(s.x,s.y);}else mv=true;});ctx.fillStyle="rgba(0,137,123,0.07)";ctx.fill();ctx.strokeStyle="rgba(0,137,123,0.28)";ctx.lineWidth=0.5;ctx.stroke();});});
      });
      const zr=R/130;
      if(zr<2){CONTINENTS.forEach((c: any)=>{const p=rotP(ll3(c.lat,c.lon)),s=prj(p);if(!s.v)return;ctx.font="bold 9px -apple-system,sans-serif";ctx.fillStyle="rgba(255,255,255,0.15)";ctx.textAlign="center";ctx.fillText(c.name,s.x,s.y);});}
      ctx.restore();
      ctx.beginPath();ctx.arc(CX,CY,R,0,Math.PI*2);ctx.strokeStyle="rgba(0,137,123,0.25)";ctx.lineWidth=1.5;ctx.stroke();
      ctx.save();ctx.beginPath();ctx.arc(CX,CY,R,0,Math.PI*2);ctx.clip();
      const now=Date.now();
      djPins.forEach((dj: any, i: number)=>{
        const p=rotP(ll3(dj.latitude,dj.longitude)),s=prj(p);
        if(!s.v)return;
        const pulse=0.55+0.45*Math.sin(now/800+i*1.4);
        ctx.beginPath();ctx.arc(s.x,s.y,10*pulse,0,Math.PI*2);ctx.strokeStyle=`rgba(0,137,123,${0.3*pulse})`;ctx.lineWidth=1;ctx.stroke();
        ctx.beginPath();ctx.arc(s.x,s.y,5,0,Math.PI*2);ctx.fillStyle="#0097A7";ctx.fill();
        ctx.font="bold 9px -apple-system,sans-serif";ctx.fillStyle="#0097A7";ctx.textAlign="left";ctx.fillText(dj.stage_name,s.x+8,s.y+3);
      });
      ctx.restore();
      requestAnimationFrame(draw);
    }

    C.addEventListener("mousedown",(e: MouseEvent)=>{drag=true;lx=e.clientX;ly=e.clientY;vx=vy=0;lastInteract=Date.now();});
    C.addEventListener("mousemove",(e: MouseEvent)=>{if(!drag)return;const dx=e.clientX-lx,dy=e.clientY-ly;vy=dx*.003;vx=dy*.003;rotY+=vy;rotX+=vx;lx=e.clientX;ly=e.clientY;lastInteract=Date.now();});
    C.addEventListener("mouseup",()=>drag=false);
    C.addEventListener("mouseleave",()=>drag=false);
    C.addEventListener("touchstart",(e: TouchEvent)=>{e.preventDefault();drag=true;lx=e.touches[0].clientX;ly=e.touches[0].clientY;lastInteract=Date.now();},{passive:false});
    C.addEventListener("touchmove",(e: TouchEvent)=>{e.preventDefault();if(!drag)return;const dx=e.touches[0].clientX-lx,dy=e.touches[0].clientY-ly;vy=dx*.003;vx=dy*.003;rotY+=vy;rotX+=vx;lx=e.touches[0].clientX;ly=e.touches[0].clientY;lastInteract=Date.now();},{passive:false});
    C.addEventListener("touchend",()=>{drag=false;lastInteract=Date.now();});
    C.addEventListener("wheel",(e: WheelEvent)=>{e.preventDefault();R=e.deltaY<0?Math.min(R*1.1,130*8):Math.max(R/1.1,130);},{passive:false});

    const zp=document.getElementById("zplus");const zm=document.getElementById("zminus");
    if(zp) zp.onclick=()=>{R=Math.min(R*1.3,130*8);};
    if(zm) zm.onclick=()=>{R=Math.max(R/1.3,130);};

    function physics(){
      if(!drag){const idle=Date.now()-lastInteract;if(idle>5000)rotY+=0.0008;else{vx*=0.92;vy*=0.92;rotX+=vx;rotY+=vy;}}
      requestAnimationFrame(physics);
    }

    fetch("https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json")
      .then(r=>r.json())
      .then((world: any)=>{
        const topo = (window as any).topojson;
        if(topo) geoFeatures=topo.feature(world,world.objects.countries).features;
        const hint=document.getElementById("globe-hint");
        if(hint) hint.textContent="Drag to spin · Zoom in · Tap a pin";
      }).catch(()=>{});

    draw();physics();
  }

  const handleReceiptRequest = async () => {
    if (!patron) return;
    setSendingReceipt(true);
    setReceiptMessage("");
    const { data: { user } } = await supabase.auth.getUser();
    if (!user?.email) { setReceiptMessage("No email on file."); setSendingReceipt(false); return; }
    const [year, month] = receiptMonth.split("-");
    const startDate = new Date(parseInt(year), parseInt(month) - 1, 1).toISOString();
    const endDate = new Date(parseInt(year), parseInt(month), 1).toISOString();
    const { data: monthRequests } = await supabase
      .from("song_requests")
      .select("*, djs(stage_name, url_slug, avatar_url)")
      .eq("patron_id", patron.id)
      .gt("created_at", startDate)
      .lt("created_at", endDate)
      .order("created_at", { ascending: false });
    const tippedRequests = (monthRequests || []).filter(r => (r.tip_amount || 0) > 0);
    const total = tippedRequests.reduce((sum: number, r: any) => sum + (r.tip_amount || 0), 0);
    if (tippedRequests.length === 0) {
      setReceiptMessage("No tips found for " + new Date(parseInt(year), parseInt(month)-1).toLocaleDateString("en-US", { month: "long", year: "numeric" }));
      setSendingReceipt(false);
      return;
    }
    const monthName = new Date(parseInt(year), parseInt(month)-1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
    const lines = tippedRequests.map((r: any) => r.song_title + " @ " + (r.djs?.stage_name || "DJ") + " — $" + r.tip_amount).join("%0A");
    const subject = "TMD Receipt — " + monthName;
    const body = "Your TMD tip receipt for " + monthName + "%0A%0A" + lines + "%0A%0ATotal: $" + total.toFixed(2) + "%0A%0AThank you for supporting live DJs!";
    window.location.href = "mailto:" + user.email + "?subject=" + subject + "&body=" + body;
    setReceiptMessage("Opening your email app...");
    setSendingReceipt(false);
  };

  const handleSave = async () => {
    if (!patron) return;
    setSaving(true);
    const { error } = await supabase.from("patrons").update({ display_name: displayName }).eq("id", patron.id);
    setSaving(false);
    if (error) { setSaveMessage("Error: " + error.message); }
    else { setSaveMessage("Saved!"); setTimeout(() => setSaveMessage(""), 3000); }
  };

  const handleSignOut = async () => { await supabase.auth.signOut(); window.location.href = "/"; };

  if (loading) return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center">
      <p className="text-sm text-gray-600 uppercase tracking-widest">Loading...</p>
    </div>
  );

  const playedCount = requests.filter(r => r.status === "played").length;
  const pendingCount = requests.filter(r => r.status === "pending" || r.status === "playing").length;
  const totalTipped = requests.reduce((sum, r) => sum + (r.tip_amount || 0), 0);
  const totalCount = requests.length;

  const badge = BADGES.find(b => totalCount >= b.min && totalCount <= b.max) || BADGES[0];
  const progress = badge.next ? Math.min(100, ((totalCount - badge.min) / (badge.next - badge.min)) * 100) : 100;

  const djCounts: Record<string, { name: string; slug: string; count: number; avatar?: string }> = {};
  requests.forEach(r => {
    if (r.djs) {
      if (!djCounts[r.dj_id]) djCounts[r.dj_id] = { name: r.djs.stage_name, slug: r.djs.url_slug, count: 0, avatar: r.djs.avatar_url || undefined };
      djCounts[r.dj_id].count++;
    }
  });
  const topDJs = Object.values(djCounts).sort((a, b) => b.count - a.count).slice(0, 8);
  const favDJ = topDJs[0];

  const initials = displayName ? displayName.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2) : "?";

  return (
    <div className="min-h-screen bg-black text-white">
      <style>{`@keyframes pulse-glow { 0%,100%{opacity:1}50%{opacity:0.4} }`}</style>

      {/* Header */}
      <header className="border-b border-white/5 px-6 py-4 sticky top-0 bg-black z-20">
        <div className="flex justify-between items-center max-w-2xl mx-auto">
          <a href="/" className="text-xs font-black tracking-[0.3em] uppercase">T·M·D</a>
          <a href="/" className="text-xs font-bold text-gray-600 hover:text-white transition">← Home</a>
          <button onClick={handleSignOut} className="text-xs text-gray-600 hover:text-white transition">Sign out</button>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-6 py-8 pb-12">

        {/* Hero */}
        <div className="rounded-2xl p-6 mb-6" style={{ background: "linear-gradient(135deg, rgba(0,137,123,0.15) 0%, rgba(0,0,0,0.8) 100%)", border: "1px solid rgba(0,137,123,0.25)" }}>
          <div className="flex items-center gap-4 mb-5">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-xl font-black flex-shrink-0"
              style={{ background: patron?.avatar_color || "rgba(0,137,123,0.4)", color: "white" }}>
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-xl font-black text-white truncate">{displayName || "Your Profile"}</h1>

            </div>
          </div>

        </div>

        {/* Stats */}
        <div className="grid grid-cols-4 gap-3 mb-6">
          {[
            { label: "Requests", value: totalCount, color: "white" },
            { label: "Played", value: playedCount, color: BRAND },
            { label: "Pending", value: pendingCount, color: "#FAC775" },
          ].map(s => (
            <div key={s.label} className="rounded-xl p-3 text-center" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
              <p className="text-xl font-black mb-0.5" style={{ color: s.color }}>{s.value}</p>
              <p className="text-xs uppercase tracking-widest text-gray-700" style={{ fontSize: "9px" }}>{s.label}</p>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex gap-0 border-b border-white/5 mb-6 overflow-x-auto scrollbar-hide" style={{ WebkitOverflowScrolling: "touch" }}>
          {(["activity", "bookings", "explore", "settings", "gifts"] as const).map(tab => (
            <button key={tab}
              onClick={() => { if (tab === "gifts") return; setActiveTab(tab); if (tab === "explore" && !globeLoaded) { setGlobeLoaded(true); } }}
              className="px-3 py-3 text-xs font-black uppercase tracking-widest transition capitalize relative flex-shrink-0"
              style={{ color: tab === "gifts" ? "#374151" : activeTab === tab ? "white" : "#4B5563", borderBottom: activeTab === tab ? "2px solid #0097A7" : "2px solid transparent", cursor: tab === "gifts" ? "default" : "pointer" }}>
              {tab === "gifts" ? (
                <span style={{ opacity: 0.4, pointerEvents: "none" }}>
                  Gifts <span style={{ fontSize: "8px", background: "rgba(250,199,117,0.15)", color: "#FAC775", border: "1px solid rgba(250,199,117,0.3)", padding: "2px 6px", borderRadius: "20px", marginLeft: "4px", verticalAlign: "middle" }}>SOON</span>
                </span>
              ) : tab}
            </button>
          ))}
        </div>

        {activeTab === "activity" && (
          <div className="space-y-5">



            {/* Favorite DJ */}
            {/* DJ Finder */}
            <div className="rounded-2xl overflow-hidden" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div className="px-4 pt-4 pb-3">
                <p className="text-xs uppercase tracking-widest text-gray-600 mb-3">Find a DJ</p>
                <div className="relative">
                  <input
                    type="text"
                    value={djSearch}
                    onChange={e => setDjSearch(e.target.value)}
                    placeholder="Search by name or venue..."
                    className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition pr-10"
                  />
                  {djSearch && (
                    <button onClick={() => setDjSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-600 hover:text-white">×</button>
                  )}
                </div>
              </div>
              {liveDJs.length === 0 ? (
                <div className="text-center py-8 px-4">
                  <p className="text-3xl mb-3">🎧</p>
                  <p className="font-black text-white text-sm mb-1">No DJs live right now</p>
                  <p className="text-xs text-gray-600">Check back later or share TMD with your favorite DJ</p>
                </div>
              ) : (
                <div className="divide-y divide-white/5">
                  {liveDJs
                    .filter(dj =>
                      djSearch === "" ||
                      dj.stage_name.toLowerCase().includes(djSearch.toLowerCase()) ||
                      (dj.current_venue || "").toLowerCase().includes(djSearch.toLowerCase())
                    )
                    .map(dj => (
                    <div key={dj.id} className="px-4 py-4">
                      <a href={"/dj/" + dj.url_slug} className="flex items-center gap-3 mb-3 hover:opacity-80 transition">
                        <div className="w-11 h-11 rounded-xl flex items-center justify-center font-black text-sm flex-shrink-0 overflow-hidden"
                          style={{ background: "rgba(0,137,123,0.2)", color: BRAND }}>
                          {dj.avatar_url
                            ? <img src={dj.avatar_url} alt={dj.stage_name} className="w-full h-full object-cover" />
                            : dj.stage_name.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-black text-white truncate">{dj.stage_name}</p>
                            <span className="flex items-center gap-1 flex-shrink-0">
                              <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: BRAND, animation: "pulse-glow 1.5s ease-in-out infinite" }} />
                              <span className="text-xs font-black" style={{ color: BRAND }}>LIVE</span>
                            </span>
                          </div>
                          <p className="text-xs text-gray-600 truncate">{dj.current_venue || "Live Now"}</p>
                          {dj.now_playing && <p className="text-xs truncate mt-0.5" style={{ color: "rgba(0,137,123,0.7)" }}>♪ {dj.now_playing}</p>}
                        </div>
                      </a>
                      <div className="flex gap-2">
                        <button
                          onClick={() => { setActiveDJ({ id: dj.id, name: dj.stage_name, slug: dj.url_slug }); setModalType("request"); }}
                          className="flex-1 py-2.5 rounded-xl font-black text-xs tracking-widest uppercase text-center transition"
                          style={{ background: BRAND, color: "white" }}>
                          <span style={{ color: "black" }}>♪</span> Song Request
                        </button>
                        <button
                          onClick={() => { setActiveDJ({ id: dj.id, name: dj.stage_name, slug: dj.url_slug }); setModalType("tip"); }}
                          className="flex-1 py-2.5 rounded-xl font-black text-xs tracking-widest uppercase text-center transition"
                          style={{ background: "transparent", border: "1px solid rgba(0,137,123,0.4)", color: "white" }}>
                          <span style={{ color: "#f87171" }}>♥</span><span style={{ color: "white" }}> TIP </span><span style={{ color: "#0097A7" }}>$</span>
                        </button>
                      </div>
                    </div>
                  ))}
                  {liveDJs.filter(dj => djSearch === "" || dj.stage_name.toLowerCase().includes(djSearch.toLowerCase()) || (dj.current_venue || "").toLowerCase().includes(djSearch.toLowerCase())).length === 0 && (
                    <div className="text-center py-6 px-4">
                      <p className="text-xs text-gray-600">No DJs match "{djSearch}"</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {favorites.length > 0 && (
              <div className="rounded-2xl overflow-hidden" style={{ background: "linear-gradient(135deg, rgba(0,137,123,0.15) 0%, rgba(0,0,0,0.6) 100%)", border: "1px solid rgba(0,137,123,0.3)" }}>
                <div className="px-5 pt-5 pb-4">
                  <p className="text-xs uppercase tracking-widest mb-4" style={{ color: "rgba(0,137,123,0.7)" }}>Your Top {favorites.length}</p>
                  <div className="grid grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
                    {favorites.map(dj => (
                      <a key={dj.slug} href={"/dj/" + dj.slug}
                        className="flex items-center gap-2.5 py-2.5 px-3 rounded-xl transition"
                        style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}>
                        <div className="w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs flex-shrink-0 overflow-hidden"
                          style={{ background: "rgba(0,137,123,0.2)", color: BRAND }}>
                          {dj.avatar ? <img src={dj.avatar} alt={dj.name} className="w-full h-full object-cover" /> : dj.name.charAt(0).toUpperCase()}
                        </div>
                        <p className="font-black text-white text-xs truncate">{dj.name}</p>
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Recent Requests */}
            <div className="rounded-2xl overflow-hidden" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div className="flex items-center justify-between px-5 pt-5 pb-3">
                <p className="text-xs uppercase tracking-widest text-gray-600">Your Request History</p>
                {requests.length > 0 && (
                  <button onClick={() => setConfirmModal({
                    message: "Clear all played and declined requests?",
                    onConfirm: async () => {
                      const patron = (await supabase.auth.getUser()).data.user;
                      if (!patron) return;
                      await supabase.from("song_requests").delete().eq("patron_id", patron.id).in("status", ["played", "declined", "pending"]);
                      setRequests(prev => prev.filter(r => r.status !== "played" && r.status !== "declined" && r.status !== "pending"));
                    }
                  })} className="text-xs font-black tracking-widest uppercase transition" style={{ color: "#4B5563" }}>
                    Clear
                  </button>
                )}
              </div>
              {requests.length > 0 && (
                <div className="flex gap-2 px-5 pb-3 overflow-x-auto">
                  {(["all", "pending", "played", "declined"] as const).map(f => (
                    <button key={f} onClick={() => setRequestFilter(f)}
                      className="px-3 py-1.5 rounded-lg font-black text-xs tracking-widest uppercase flex-shrink-0 transition"
                      style={{ background: requestFilter === f ? "rgba(0,137,123,0.15)" : "rgba(255,255,255,0.04)", color: requestFilter === f ? "#0097A7" : "#6B7280", border: requestFilter === f ? "1px solid rgba(0,137,123,0.3)" : "1px solid rgba(255,255,255,0.06)" }}>
                      {f}
                    </button>
                  ))}
                </div>
              )}
              {requests.length > 0 && (
                <div className="flex gap-2 px-5 pb-3 items-center">
                  <input type="date" value={requestDateFrom} onChange={e => setRequestDateFrom(e.target.value)}
                    className="flex-1 bg-black border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-white/25 transition" />
                  <span className="text-gray-600 text-xs font-black">—</span>
                  <input type="date" value={requestDateTo} onChange={e => setRequestDateTo(e.target.value)}
                    className="flex-1 bg-black border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-white/25 transition" />
                  {(requestDateFrom || requestDateTo) && (
                    <button onClick={() => { setRequestDateFrom(""); setRequestDateTo(""); }}
                      className="text-gray-600 hover:text-white text-xs font-black transition flex-shrink-0">✕</button>
                  )}
                </div>
              )}
              {requests.length === 0 ? (
                <div className="text-center py-12 px-5">
                  <p className="text-4xl mb-4">🎵</p>
                  <p className="font-black text-white mb-2">No requests yet</p>
                  <p className="text-xs text-gray-600 mb-6">Find a live DJ and request your first song</p>
                  <a href="/" className="px-6 py-3 rounded-xl font-black text-xs tracking-widest uppercase text-white inline-block" style={{ background: BRAND }}>
                    FIND A DJ
                  </a>
                </div>
              ) : (
                <div className="divide-y divide-white/5 max-h-96 overflow-y-auto">
                  {requests.filter(req => {
                    if (requestFilter !== "all" && req.status !== requestFilter) return false;
                    if (requestDateFrom && req.created_at < requestDateFrom) return false;
                    if (requestDateTo && req.created_at > requestDateTo + "T23:59:59") return false;
                    return true;
                  }).map(req => (
                    <div key={req.id} className="flex items-center justify-between px-5 py-3.5" style={{ opacity: req.status === "declined" ? 0.35 : 1 }}>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-black truncate" style={{ color: req.status === "declined" ? "#6B7280" : "white", textDecoration: req.status === "declined" ? "line-through" : "none" }}>{req.song_title}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          {req.artist && <p className="text-xs text-gray-600 truncate">{req.artist}</p>}
                          {req.djs && <p className="text-xs text-gray-700">@ {req.djs.stage_name}</p>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 ml-3 flex-shrink-0">

                        {req.status === "played" && (
                          <span className="text-base font-black" style={{ color: BRAND }}>✓</span>
                        )}
                        {req.status === "playing" && (
                          <span className="text-xs px-2 py-0.5 rounded-full font-black" style={{ background: "rgba(250,199,117,0.15)", color: "#FAC775" }}>● now playing</span>
                        )}
                        {req.status === "pending" && (
                          <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(255,255,255,0.05)", color: "#6B7280" }}>in queue</span>
                        )}
                        {req.status === "declined" && (
                          <span className="text-xs" style={{ color: "rgba(255,255,255,0.2)" }}>—</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "bookings" && (
          <div className="space-y-4">
            {patronBookings.length > 0 && (
              <div className="flex gap-2 items-center">
                <input type="text" value={bookingSearch} onChange={e => setBookingSearch(e.target.value)}
                  placeholder="Search by DJ, event type, or location..."
                  className="flex-1 bg-black border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-white/25 transition" />
                <button onClick={async () => {
                  setConfirmModal({
                    message: "Clear all cancelled and declined bookings?",
                    onConfirm: async () => {
                      const toDelete = patronBookings.filter(b => b.status === "cancelled" || b.status === "declined");
                      for (const b of toDelete) {
                        await supabase.from("booking_requests").delete().eq("id", b.id);
                      }
                      setPatronBookings(prev => prev.filter(b => b.status !== "cancelled" && b.status !== "declined"));
                    }
                  });
                }} className="px-4 py-2.5 rounded-xl font-black text-xs tracking-widest uppercase transition flex-shrink-0"
                  style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "#6B7280" }}>
                  Clear
                </button>
              </div>
            )}
            {patronBookings.length === 0 ? (
              <div className="rounded-2xl p-10 text-center" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
                
                <p className="font-black text-white mb-2">No bookings yet</p>
                <p className="text-xs text-gray-600">Visit a DJ profile and tap Book Me to request a booking</p>
              </div>
            ) : (
              patronBookings.filter(b => {
                if (!bookingSearch.trim()) return true;
                const q = bookingSearch.toLowerCase();
                return (
                  (b.event_type || "").toLowerCase().includes(q) ||
                  (b.location || "").toLowerCase().includes(q) ||
                  (b.djs?.stage_name || "").toLowerCase().includes(q)
                );
              }).map((b) => (
                <div key={b.id} className="rounded-2xl p-5 space-y-3" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid " + (b.status === "accepted" ? "rgba(0,137,123,0.4)" : b.status === "declined" ? "rgba(248,113,113,0.2)" : "rgba(255,255,255,0.08)") }}>
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-black text-white">{b.event_type}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{new Date(b.event_date).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</p>
                    </div>
                    <span className="text-xs font-black px-3 py-1.5 rounded-full flex-shrink-0" style={{
                      background: b.status === "accepted" ? "rgba(0,137,123,0.2)" : (b.status === "declined" || b.status === "cancelled") ? "rgba(248,113,113,0.1)" : "rgba(250,199,117,0.15)",
                      color: b.status === "accepted" ? "#0097A7" : (b.status === "declined" || b.status === "cancelled") ? "#f87171" : "#FAC775"
                    }}>
                      {b.status === "pending" ? "PENDING" : b.status === "cancelled" ? "CANCELLED" : b.status.toUpperCase()}
                    </span>
                  </div>
                  {b.djs && (
                    <a href={"/dj/" + b.djs.url_slug} className="flex items-center gap-2 text-xs font-black" style={{ color: "#0097A7" }}>
                      ↗ {b.djs.stage_name}
                    </a>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs text-gray-600 mb-0.5">Location</p>
                      <p className="text-sm font-black text-white">{b.location}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-600 mb-0.5">Hours</p>
                      <p className="text-sm font-black text-white">{b.hours} hrs{b.start_time ? " · " + b.start_time.slice(0,5) : ""}</p>
                    </div>
                  </div>
                  {b.budget && (
                    <div>
                      <p className="text-xs text-gray-600 mb-0.5">Budget</p>
                      <p className="text-sm font-black text-white">${b.budget}</p>
                    </div>
                  )}
                  {b.status === "accepted" && (
                    <div className="rounded-xl p-3" style={{ background: "rgba(0,137,123,0.08)", border: "1px solid rgba(0,137,123,0.2)" }}>
                      <p className="text-xs font-black" style={{ color: "#0097A7" }}>✓ Confirmed — the DJ will reach out to finalize details</p>
                    </div>
                  )}
                  {b.status === "declined" && (
                    <div className="rounded-xl p-3" style={{ background: "rgba(248,113,113,0.06)", border: "1px solid rgba(248,113,113,0.15)" }}>
                      <p className="text-xs font-black text-red-400">The DJ is unavailable for this date</p>
                    </div>
                  )}
                  {(b.status === "pending" || b.status === "accepted") && (
                    <button onClick={async () => {
                      const eventDate = new Date(b.event_date);
                      const now = new Date();
                      const hoursUntilEvent = (eventDate.getTime() - now.getTime()) / (1000 * 60 * 60);
                      const within72hrs = hoursUntilEvent <= 72 && hoursUntilEvent > 0;
                      setConfirmModal({
                        message: within72hrs
                          ? "⚠️ This event is within 72 hours. Cancelling now means you forfeit your deposit. Are you sure?"
                          : "Are you sure you want to cancel this booking?",
                        onConfirm: async () => {
                          await supabase.from("booking_requests").update({ status: "cancelled" }).eq("id", b.id);
                          setPatronBookings(prev => prev.map(x => x.id === b.id ? { ...x, status: "cancelled" } : x));
                        }
                      });
                    }}
                      className="w-full py-2.5 rounded-xl font-black text-xs tracking-widest uppercase transition mt-1"
                      style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)", color: "#f87171" }}>
                      Cancel Booking
                    </button>
                  )}
                  {b.status === "cancelled" && (
                    <div className="rounded-xl p-3" style={{ background: "rgba(248,113,113,0.06)", border: "1px solid rgba(248,113,113,0.15)" }}>
                      <p className="text-xs font-black text-red-400">Booking cancelled</p>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === "gifts" && (
          <div className="space-y-5">

            {/* Hero */}
            <div className="rounded-2xl p-6 text-center" style={{ background: "linear-gradient(135deg, rgba(250,199,117,0.12) 0%, rgba(0,0,0,0.8) 100%)", border: "1px solid rgba(250,199,117,0.25)" }}>
              <div className="text-4xl mb-3">🎁</div>
              <h2 className="text-xl font-black text-white mb-2">Partying Gifts</h2>
              <p className="text-xs text-gray-500 leading-relaxed max-w-xs mx-auto">Keep showing love and earn gifts from DJs and TMD. The more you tip and request the more you get back.</p>
            </div>

            {/* How it works */}
            <div className="rounded-2xl overflow-hidden" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <p className="text-xs uppercase tracking-widest text-gray-600 px-5 pt-5 pb-3">How It Works</p>
              <div className="divide-y divide-white/5">
                {[
                  { icon: "🎵", title: "Request & Tip", desc: "Every request and tip earns you points toward gifts" },
                  { icon: "⭐", title: "Level Up", desc: "Hit REGULAR, VIP, or LEGEND status to unlock bigger gifts" },
                  { icon: "🎁", title: "Receive Gifts", desc: "DJs and TMD send you real gifts — drinks, gift cards, venue entry and more" },
                  { icon: "📱", title: "Redeem", desc: "Show your QR code at the venue or redeem digitally right here" },
                ].map((s, i) => (
                  <div key={i} className="flex items-start gap-4 px-5 py-4">
                    <span className="text-2xl flex-shrink-0">{s.icon}</span>
                    <div>
                      <p className="font-black text-white text-sm mb-0.5">{s.title}</p>
                      <p className="text-xs text-gray-600">{s.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Current status */}
            <div className="rounded-2xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <p className="text-xs uppercase tracking-widest text-gray-600 mb-4">Your Gift Status</p>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{badge.label === "LEGEND" ? "👑" : badge.label === "VIP" ? "💜" : badge.label === "REGULAR" ? "⭐" : "🌱"}</span>
                  <div>
                    <p className="font-black text-white">{badge.label}</p>
                    <p className="text-xs text-gray-600">{totalCount} request{totalCount !== 1 ? "s" : ""} sent</p>
                  </div>
                </div>
                <span className="text-xs font-black px-3 py-1.5 rounded-full" style={{ background: badge.color + "22", color: badge.color, border: "1px solid " + badge.color + "44" }}>
                  {badge.label}
                </span>
              </div>
              <div className="w-full rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.06)", height: "4px" }}>
                <div className="h-full rounded-full transition-all" style={{ background: badge.color, width: progress + "%" }} />
              </div>
              {badge.next && <p className="text-xs text-gray-700 mt-2">{badge.next - totalCount} more requests to unlock {BADGES[BADGES.indexOf(badge) + 1]?.label} gifts</p>}
            </div>

            {/* Gift tiers */}
            <div className="rounded-2xl overflow-hidden" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <p className="text-xs uppercase tracking-widest text-gray-600 px-5 pt-5 pb-3">Gift Tiers</p>
              <div className="divide-y divide-white/5">
                {[
                  { tier: "NEWCOMER", emoji: "🌱", color: "#6B7280", gifts: ["Welcome message from DJ", "TMD profile badge"], req: "0+ requests" },
                  { tier: "REGULAR", emoji: "⭐", color: "#0097A7", gifts: ["Free drink voucher", "Priority request queue"], req: "5+ requests" },
                  { tier: "VIP", emoji: "💜", color: "#C084FC", gifts: ["Venue entry voucher", "Gas gift card", "DoorDash credit", "DJ shoutout"], req: "20+ requests" },
                  { tier: "LEGEND", emoji: "👑", color: "#FFD700", gifts: ["Visa gift card", "Meet the DJ", "TMD merch", "Free venue table", "Unlimited priority requests"], req: "50+ requests" },
                ].map((t, i) => (
                  <div key={i} className="px-5 py-4" style={{ opacity: totalCount >= parseInt(t.req) ? 1 : 0.5 }}>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{t.emoji}</span>
                        <span className="text-sm font-black" style={{ color: t.color }}>{t.tier}</span>
                      </div>
                      <span className="text-xs text-gray-600">{t.req}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {t.gifts.map((g, j) => (
                        <span key={j} className="text-xs px-2.5 py-1 rounded-full" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", color: "#9CA3AF" }}>
                          {g}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Incoming gifts placeholder */}
            <div className="rounded-2xl p-6 text-center" style={{ background: "rgba(250,199,117,0.05)", border: "1px solid rgba(250,199,117,0.15)" }}>
              <p className="text-3xl mb-3">📬</p>
              <p className="font-black text-white mb-1">No gifts yet</p>
              <p className="text-xs text-gray-600">Keep tipping and requesting — DJs are watching their top patrons</p>
            </div>

          </div>
        )}

        {activeTab === "explore" && (
          <div>
            <p className="text-xs uppercase tracking-widest text-gray-600 mb-4">Live DJs Right Now</p>
            <div id="globe-container" className="rounded-2xl overflow-hidden" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div style={{ padding: "16px 16px 8px", textAlign: "center" }}>
                <span style={{ color: "#0097A7", fontSize: "11px", fontWeight: 900, letterSpacing: ".2em", textTransform: "uppercase" }}>● Live DJs Worldwide</span>
              </div>
              {globeLoaded && <canvas id="tmd-globe" width="340" height="340" style={{ display: "block", margin: "0 auto", cursor: "grab", touchAction: "none" }}></canvas>}
              {!globeLoaded && <div style={{ height: "340px", display: "flex", alignItems: "center", justifyContent: "center" }}><p style={{ color: "#4B5563", fontSize: "12px" }}>Loading globe...</p></div>}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "12px", padding: "8px 16px" }}>
                <button id="zminus" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "white", width: "32px", height: "32px", borderRadius: "50%", fontSize: "18px", cursor: "pointer" }}>−</button>
                <span id="zlabel" style={{ color: "#4B5563", fontSize: "11px", minWidth: "60px", textAlign: "center" }}>World</span>
                <button id="zplus" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "white", width: "32px", height: "32px", borderRadius: "50%", fontSize: "18px", cursor: "pointer" }}>+</button>
              </div>
              <p id="globe-hint" style={{ color: "#4B5563", fontSize: "11px", textAlign: "center", padding: "0 16px 12px" }}>Loading live DJs...</p>
            </div>
            {/* DJ card pops up when pin tapped */}
            <div id="globe-dj-card" style={{ display: "none", background: "rgba(0,137,123,0.08)", border: "1px solid rgba(0,137,123,0.3)", borderRadius: "16px", padding: "16px", marginTop: "12px" }}>
            </div>
            {liveDJs.length > 0 && (
              <div className="mt-4 space-y-2">
                {liveDJs.map(dj => (
                  <a key={dj.id} href={"/dj/" + dj.url_slug}
                    className="flex items-center gap-3 p-4 rounded-2xl transition hover:opacity-80"
                    style={{ background: "rgba(0,137,123,0.06)", border: "1px solid rgba(0,137,123,0.15)" }}>
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm flex-shrink-0"
                      style={{ background: "rgba(0,137,123,0.2)", color: "#0097A7" }}>
                      {dj.avatar_url
                        ? <img src={dj.avatar_url} alt={dj.stage_name} className="w-full h-full object-cover rounded-xl" />
                        : dj.stage_name.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-black text-white text-sm truncate">{dj.stage_name}</p>
                      <p className="text-xs truncate" style={{ color: "#0097A7" }}>
                        {dj.current_venue ? "Live at " + dj.current_venue : "Live Now"}
                        {dj.now_playing ? " · " + dj.now_playing : ""}
                      </p>
                    </div>
                    <span className="text-xs font-black flex-shrink-0" style={{ color: "#0097A7" }}>→</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "settings" && (
          <div className="space-y-5">
            <div className="rounded-2xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <p className="text-xs uppercase tracking-widest text-gray-600 mb-4">Display Name</p>
              <input type="text" value={displayName} onChange={e => setDisplayName(e.target.value)}
                placeholder="What should DJs call you?"
                className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition mb-4" />
              {saveMessage && <p className="text-xs mb-3" style={{ color: saveMessage.startsWith("Error") ? "#f87171" : BRAND }}>{saveMessage}</p>}
              <button onClick={handleSave} disabled={saving}
                className="w-full py-3.5 rounded-xl font-black tracking-widest text-white text-sm transition disabled:opacity-50"
                style={{ background: BRAND }}>
                {saving ? "SAVING..." : "SAVE CHANGES"}
              </button>
            </div>
            <div className="rounded-2xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <p className="text-xs uppercase tracking-widest text-gray-600 mb-4">Monthly Receipt</p>
              <p className="text-xs text-gray-600 mb-4">Request a receipt of your tips for any month — sent to your email.</p>
              <div className="flex gap-2 mb-3">
                <input
                  type="month"
                  value={receiptMonth}
                  onChange={(e) => setReceiptMonth(e.target.value)}
                  className="flex-1 bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition"
                />
                <button onClick={handleReceiptRequest} disabled={sendingReceipt}
                  className="px-5 py-3 rounded-xl font-black text-xs tracking-widest uppercase text-white transition disabled:opacity-50"
                  style={{ background: BRAND }}>
                  {sendingReceipt ? "..." : "EMAIL ME"}
                </button>
              </div>
              {receiptMessage && <p className="text-xs" style={{ color: receiptMessage.includes("No tips") ? "#f87171" : BRAND }}>{receiptMessage}</p>}
            </div>

            <div className="rounded-2xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <p className="text-xs uppercase tracking-widest text-gray-600 mb-4">Account</p>
              <button onClick={handleSignOut} className="text-xs font-black text-red-500 hover:text-red-400 tracking-wider uppercase transition">
                Sign Out
              </button>
            </div>
          </div>
        )}
      </div>


    {/* Modals */}
    {activeDJ && modalType === "request" && (
      <RequestModal
        djId={activeDJ.id}
        djName={activeDJ.name}
        djSlug={activeDJ.slug}
        onClose={() => { setActiveDJ(null); setModalType(null); }}
      />
    )}
    {playingToast && (
      <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[200] px-4 w-full max-w-sm">
        <div className="rounded-2xl px-5 py-4 flex items-center gap-4 shadow-2xl"
          style={{ background: "#0097A7", border: "1px solid rgba(255,255,255,0.15)" }}>
          <span className="text-2xl flex-shrink-0">🎵</span>
          <div className="flex-1 min-w-0">
            <p className="text-white font-black text-sm truncate">Your song is playing!</p>
            <p className="text-white/80 text-xs truncate">{playingToast.song} · {playingToast.dj}</p>
          </div>
          <button onClick={() => setPlayingToast(null)} className="text-white/60 hover:text-white text-lg leading-none flex-shrink-0">×</button>
        </div>
      </div>
    )}
    {confirmModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center px-6" onClick={() => setConfirmModal(null)}>
          <div className="bg-[#0a0a0a] border border-white/10 rounded-2xl p-6 w-full max-w-sm space-y-4" onClick={e => e.stopPropagation()}>
            <p className="text-white font-black text-base text-center">{confirmModal.message}</p>
            <div className="flex gap-3">
              <button onClick={() => setConfirmModal(null)} className="flex-1 py-3 rounded-xl font-black text-xs tracking-widest uppercase transition" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "#6B7280" }}>Cancel</button>
              <button onClick={() => { confirmModal.onConfirm(); setConfirmModal(null); }} className="flex-1 py-3 rounded-xl font-black text-xs tracking-widest uppercase transition" style={{ background: "rgba(248,113,113,0.12)", border: "1px solid rgba(248,113,113,0.3)", color: "#f87171" }}>Confirm</button>
            </div>
          </div>
        </div>
      )}
    {activeDJ && modalType === "tip" && (
      <TipModal
        djId={activeDJ.id}
        djName={activeDJ.name}
        djSlug={activeDJ.slug}
        onClose={() => { setActiveDJ(null); setModalType(null); }}
      />
    )}
    </div>
  );
}

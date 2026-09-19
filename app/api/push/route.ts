import { NextRequest, NextResponse } from "next/server";
import { adminClient } from "../../lib/server-auth";
import { sendPush } from "../../lib/push";

const LOOKBACK_MS = 60 * 1000;

export async function POST(request: NextRequest) {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { type, djId } = body || {};
  if (!type || !djId) {
    return NextResponse.json({ error: "Missing type or djId" }, { status: 400 });
  }

  const supabase = adminClient();
  const since = new Date(Date.now() - LOOKBACK_MS).toISOString();

  try {
    if (type === "tip") {
      const { data: tip } = await supabase
        .from("tips")
        .select("amount, created_at")
        .eq("dj_id", djId)
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!tip) return NextResponse.json({ sent: false });
      const amount = (tip.amount / 100).toFixed(2);
      await sendPush(djId, "New Tip!", "$" + amount + " tip received");
      return NextResponse.json({ sent: true });
    }

    if (type === "song_request") {
      const { data: req } = await supabase
        .from("song_requests")
        .select("song_title, artist, tip_amount, created_at")
        .eq("dj_id", djId)
        .eq("status", "pending")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!req) return NextResponse.json({ sent: false });
      const title =
        "New Song Request" +
        (Number(req.tip_amount) > 0 ? " + $" + Number(req.tip_amount).toFixed(2) + " tip" : "");
      const text = req.song_title + (req.artist ? " by " + req.artist : "");
      await sendPush(djId, title, text);
      return NextResponse.json({ sent: true });
    }

    if (type === "booking") {
      const { data: booking } = await supabase
        .from("booking_requests")
        .select("event_type, event_date, contact_name, created_at")
        .eq("dj_id", djId)
        .eq("status", "pending")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!booking) return NextResponse.json({ sent: false });
      const text = booking.event_type + " on " + booking.event_date + " from " + booking.contact_name;
      await sendPush(djId, "New Booking Request!", text);
      return NextResponse.json({ sent: true });
    }

    return NextResponse.json({ error: "Unknown type" }, { status: 400 });
  } catch (err: any) {
    console.error("Push route error:", err?.message);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

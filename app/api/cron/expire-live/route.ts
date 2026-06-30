import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const now = new Date().toISOString();

  // Expire any DJ whose self-selected live session has passed its end time.
  // Falls back to nothing for DJs without live_until set (shouldn't happen going forward,
  // but protects against legacy rows).
  const { data, error } = await supabase
    .from("djs")
    .update({ is_live: false, now_playing: "", now_playing_art: null, went_live_at: null, live_until: null })
    .eq("is_live", true)
    .not("live_until", "is", null)
    .lt("live_until", now)
    .select("id, stage_name");

  if (error) {
    console.error("Cron expire-live error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }

  return NextResponse.json({ expired: data?.length || 0, djs: data });
}

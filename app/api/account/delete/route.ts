import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: NextRequest) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { userId } = await request.json();
  if (!userId) return NextResponse.json({ error: "Missing userId" }, { status: 400 });

  try {
    // Delete song requests
    await supabase.from("song_requests").delete().eq("dj_id", userId);
    await supabase.from("song_requests").delete().eq("patron_id", userId);

    // Delete tips
    await supabase.from("tips").delete().eq("dj_id", userId);

    // Delete booking requests
    await supabase.from("booking_requests").delete().eq("dj_id", userId);

    // Delete events
    await supabase.from("dj_events").delete().eq("dj_id", userId);

    // Delete pending transfers
    await supabase.from("pending_transfers").delete().eq("dj_id", userId);

    // Delete DJ profile
    await supabase.from("djs").delete().eq("id", userId);

    // Delete patron profile
    await supabase.from("patrons").delete().eq("id", userId);

    // Delete favorites
    await supabase.from("favorites").delete().eq("patron_id", userId);
    await supabase.from("favorites").delete().eq("dj_id", userId);

    // Delete auth user
    const { error: authError } = await supabase.auth.admin.deleteUser(userId);
    if (authError) {
      console.error("Auth delete error:", authError);
      return NextResponse.json({ error: authError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Account deletion error:", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Unknown error" }, { status: 500 });
  }
}

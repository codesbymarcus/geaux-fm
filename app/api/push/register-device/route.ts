import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: NextRequest) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { token, platform, userId } = await request.json();
  if (!token) return NextResponse.json({ error: "Missing token" }, { status: 400 });

  // If userId provided, save directly
  if (userId) {
    const { error } = await supabase.from("device_tokens").upsert(
      { user_id: userId, token, platform: platform || "ios" },
      { onConflict: "user_id,token" }
    );
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true, matched: true });
  }

  // No userId yet - store token with placeholder, update when DJ logs in
  const { error } = await supabase.from("device_tokens").upsert(
    { user_id: "00000000-0000-0000-0000-000000000000", token, platform: platform || "ios" },
    { onConflict: "user_id,token" }
  );

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true, matched: false });
}

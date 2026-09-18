import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: NextRequest) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { userId, token, platform } = await request.json();
  if (!userId || !token) return NextResponse.json({ error: "Missing fields" }, { status: 400 });

  const { error } = await supabase.from("device_tokens").upsert(
    { user_id: userId, token, platform: platform || "ios" },
    { onConflict: "user_id,token" }
  );

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}

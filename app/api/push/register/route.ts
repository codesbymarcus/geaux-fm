import { NextRequest, NextResponse } from "next/server";
import { adminClient, requireUser } from "../../../lib/server-auth";

export async function POST(request: NextRequest) {
  const user = await requireUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { token, platform } = await request.json();
  if (!token) return NextResponse.json({ error: "Missing token" }, { status: 400 });

  const supabase = adminClient();
  const { error } = await supabase.from("device_tokens").upsert(
    { user_id: user.id, token, platform: platform || "ios" },
    { onConflict: "user_id,token" }
  );

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}

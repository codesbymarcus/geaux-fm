import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: NextRequest) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { userId } = await request.json();
  if (!userId) return NextResponse.json({ error: "Missing userId" }, { status: 400 });

  // Find unclaimed tokens (placeholder user_id)
  const { data: unclaimed } = await supabase
    .from("device_tokens")
    .select("id, token")
    .eq("user_id", "00000000-0000-0000-0000-000000000000")
    .order("created_at", { ascending: false })
    .limit(1);

  if (!unclaimed || unclaimed.length === 0) {
    return NextResponse.json({ claimed: false });
  }

  // Claim it for this user
  const { error } = await supabase
    .from("device_tokens")
    .update({ user_id: userId })
    .eq("id", unclaimed[0].id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ claimed: true, token: unclaimed[0].token.substring(0, 8) + "..." });
}

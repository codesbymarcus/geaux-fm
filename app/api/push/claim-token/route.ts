import { NextRequest, NextResponse } from "next/server";
import { adminClient, requireUser } from "../../../lib/server-auth";

export async function POST(request: NextRequest) {
  const user = await requireUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const supabase = adminClient();
  const userId = user.id;

  const { data: unclaimed } = await supabase
    .from("device_tokens")
    .select("id, token")
    .eq("user_id", "00000000-0000-0000-0000-000000000000")
    .order("created_at", { ascending: false })
    .limit(1);

  if (!unclaimed || unclaimed.length === 0) {
    return NextResponse.json({ claimed: false });
  }

  const { error } = await supabase
    .from("device_tokens")
    .update({ user_id: userId })
    .eq("id", unclaimed[0].id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ claimed: true, token: unclaimed[0].token.substring(0, 8) + "..." });
}

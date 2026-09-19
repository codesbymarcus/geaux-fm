import { NextRequest, NextResponse } from "next/server";
import { adminClient, requireUser } from "../../../lib/server-auth";
import { sendPush } from "../../../lib/push";

export async function POST(request: NextRequest) {
  const user = await requireUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await request.json();
    const record = body.record || body;
    const { conversation_id, text } = record;

    if (!conversation_id || !text) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

    const sender_id = user.id;
    const supabase = adminClient();

    const { data: membership } = await supabase
      .from("conversation_participants")
      .select("user_id")
      .eq("conversation_id", conversation_id)
      .eq("user_id", sender_id)
      .maybeSingle();
    if (!membership) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const { data: sender } = await supabase
      .from("djs")
      .select("stage_name")
      .eq("id", sender_id)
      .single();

    const { data: participants } = await supabase
      .from("conversation_participants")
      .select("user_id")
      .eq("conversation_id", conversation_id)
      .neq("user_id", sender_id);

    if (!participants || participants.length === 0) {
      return NextResponse.json({ sent: 0 });
    }

    let sent = 0;
    for (const p of participants) {
      try {
        await sendPush(
          p.user_id,
          (sender?.stage_name || "DJ") + " sent you a message",
          text.length > 100 ? text.substring(0, 100) + "..." : text
        );
        sent++;
      } catch {}
    }

    return NextResponse.json({ sent });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const record = body.record || body;
    const { conversation_id, sender_id, text } = record;

    if (!conversation_id || !sender_id || !text) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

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
        await fetch("https://jcakgytavagxidemzwik.supabase.co/functions/v1/send-push", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": "Bearer " + process.env.SUPABASE_SERVICE_ROLE_KEY,
          },
          body: JSON.stringify({
            djId: p.user_id,
            title: (sender?.stage_name || "DJ") + " sent you a message",
            body: text.length > 100 ? text.substring(0, 100) + "..." : text,
          }),
        });
        sent++;
      } catch {}
    }

    return NextResponse.json({ sent });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

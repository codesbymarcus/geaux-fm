import re
import pathlib

root = pathlib.Path(".")

def read(p):
    return (root / p).read_text()

def write(p, content):
    (root / p).write_text(content)

def ws_pattern(s):
    parts = re.split(r"\s+", s.strip())
    return r"\s+".join(re.escape(p) for p in parts)

def regex_patch(path, old_canonical, new, count=1):
    content = read(path)
    pattern = re.compile(ws_pattern(old_canonical))
    new_content, n = pattern.subn(lambda m: new, content)
    assert n == count, (
        f"{path}: expected {count} match(es), found {n}\n"
        f"Looking for (whitespace-flexible):\n{old_canonical}"
    )
    write(path, new_content)
    print(f"patched {path} ({n} match)")

def literal_patch(path, old, new, count=1):
    content = read(path)
    n = content.count(old)
    assert n == count, f"{path}: expected {count} occurrence(s), found {n}\nLooking for:\n{old}"
    write(path, content.replace(old, new))
    print(f"patched {path} ({n} match)")

def overwrite_if_marker(path, marker, new_content):
    current = read(path)
    assert marker in current, f"{path}: expected marker not found — file may have changed:\n{marker}"
    write(path, new_content)
    print(f"rewrote {path}")

# 1. New shared push helper
write("app/lib/push.ts", '''export async function sendPush(djId: string, title: string, body: string) {
  const res = await fetch(
    "https://jcakgytavagxidemzwik.supabase.co/functions/v1/send-push",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + process.env.SUPABASE_SERVICE_ROLE_KEY,
      },
      body: JSON.stringify({ djId, title, body }),
    }
  );
  return res.json().catch(() => null);
}
''')
print("created app/lib/push.ts")

# 2. /api/push — type-based lookup, no client-supplied title/body
overwrite_if_marker(
    "app/api/push/route.ts",
    "jcakgytavagxidemzwik.supabase.co/functions/v1/send-push",
    '''import { NextRequest, NextResponse } from "next/server";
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
''',
)

# 3. /api/push/dm — auth + participant check
overwrite_if_marker(
    "app/api/push/dm/route.ts",
    "const { conversation_id, sender_id, text } = record;",
    '''import { NextRequest, NextResponse } from "next/server";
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
''',
)

# 4. /api/push/register — auth, drop userId from body
overwrite_if_marker(
    "app/api/push/register/route.ts",
    'const { userId, token, platform } = await request.json();',
    '''import { NextRequest, NextResponse } from "next/server";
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
''',
)

# 5. /api/push/claim-token — auth, drop userId from body
overwrite_if_marker(
    "app/api/push/claim-token/route.ts",
    'const { userId } = await request.json();',
    '''import { NextRequest, NextResponse } from "next/server";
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
''',
)

# 6. dashboard/page.tsx — use authedPost for register + claim-token (already imported)
regex_patch(
    "app/dashboard/page.tsx",
    '''await fetch("/api/push/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId: user.id, token: token.value, platform: "ios" }), });''',
    'await authedPost("/api/push/register", { token: token.value, platform: "ios" });',
)
regex_patch(
    "app/dashboard/page.tsx",
    '''const res = await fetch("/api/push/claim-token", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId: user.id }), });''',
    'const res = await authedPost("/api/push/claim-token");',
)

# 7. DJInbox.tsx — import authedPost, use it for /api/push/dm
literal_patch(
    "app/components/DJInbox.tsx",
    'import { supabase } from "../lib/supabase";',
    'import { supabase, authedPost } from "../lib/supabase";',
)
regex_patch(
    "app/components/DJInbox.tsx",
    '''fetch("/api/push/dm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ conversation_id: activeConvo, sender_id: djId, text: msgText }), }).catch(() => {});''',
    'authedPost("/api/push/dm", { conversation_id: activeConvo, text: msgText }).catch(() => {});',
)

# 8. RequestSongButton.tsx — server derives text from the row, client just flags the type
literal_patch(
    "app/dj/[stage_name]/RequestSongButton.tsx",
    'body: JSON.stringify({ djId, title: "New Song Request", body: (selectedTrack?.name || query) + (selectedTrack?.artists?.[0]?.name ? " by " + selectedTrack.artists[0].name : "") }),',
    'body: JSON.stringify({ type: "song_request", djId }),',
)

# 9. BookingModal.tsx — same idea
literal_patch(
    "app/dj/[stage_name]/BookingModal.tsx",
    'body: JSON.stringify({ djId, title: "New Booking Request!", body: eventType + " on " + eventDate + " from " + contactName.trim() }),',
    'body: JSON.stringify({ type: "booking", djId }),',
)

# 10. pay/page.tsx — two identical tip-push calls (express checkout + regular pay)
literal_patch(
    "app/pay/page.tsx",
    'fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ djId, title: "New Tip!", body: "$" + amount + " tip received" }) }).catch(() => {});',
    'fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "tip", djId }) }).catch(() => {});',
    count=2,
)

# 11. Stripe webhook — call sendPush directly instead of hitting /api/push over HTTP
literal_patch(
    "app/api/stripe/webhook/route.ts",
    'import { createClient } from "@supabase/supabase-js";',
    'import { createClient } from "@supabase/supabase-js";\nimport { sendPush } from "../../../lib/push";',
)
regex_patch(
    "app/api/stripe/webhook/route.ts",
    '''await fetch(new URL("/api/push", "https://geaux.fm").toString(), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ djId: authDjId, title: pushTitle, body: pushBody }), });''',
    "await sendPush(authDjId, pushTitle, pushBody);",
)

print("\nAll patches applied.")

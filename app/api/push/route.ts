import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const body = await request.json();

  try {
    const res = await fetch("https://jcakgytavagxidemzwik.supabase.co/functions/v1/send-push", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + process.env.SUPABASE_SERVICE_ROLE_KEY,
      },
      body: JSON.stringify(body),
    });

    const data = await res.json();
    return NextResponse.json(data);
  } catch (err: any) {
    console.error("Push proxy error:", err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

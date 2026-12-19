import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { requireUser } from "../../../lib/server-auth";

export async function POST(request: NextRequest) {
  if (!process.env.STRIPE_SECRET_KEY) {
    return NextResponse.json({ error: "Stripe not configured" }, { status: 500 });
  }

  const user = await requireUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const { paymentIntentId, action } = await request.json();

  if (!paymentIntentId || !action) {
    return NextResponse.json({ error: "Missing paymentIntentId or action" }, { status: 400 });
  }
  if (action !== "capture" && action !== "cancel") {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  try {
    // Ownership comes from the intent's own metadata, set server-side when
    // the intent was created. The song_requests row is not trusted here:
    // anyone can insert into that table.
    const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
    if (!intent.metadata?.djId || intent.metadata.djId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (action === "capture") {
      await stripe.paymentIntents.capture(paymentIntentId);
      return NextResponse.json({ success: true, action: "captured" });
    } else {
      await stripe.paymentIntents.cancel(paymentIntentId);
      return NextResponse.json({ success: true, action: "canceled" });
    }
  } catch (err) {
    console.error("Capture/cancel error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}

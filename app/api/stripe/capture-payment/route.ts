import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";

export async function POST(request: NextRequest) {
  if (!process.env.STRIPE_SECRET_KEY) {
    return NextResponse.json({ error: "Stripe not configured" }, { status: 500 });
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const { paymentIntentId, action } = await request.json();

  if (!paymentIntentId || !action) {
    return NextResponse.json({ error: "Missing paymentIntentId or action" }, { status: 400 });
  }

  try {
    if (action === "capture") {
      await stripe.paymentIntents.capture(paymentIntentId);
      return NextResponse.json({ success: true, action: "captured" });
    } else if (action === "cancel") {
      await stripe.paymentIntents.cancel(paymentIntentId);
      return NextResponse.json({ success: true, action: "canceled" });
    } else {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }
  } catch (err) {
    console.error("Capture/cancel error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}

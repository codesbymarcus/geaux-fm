import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: NextRequest) {
  try {
    if (!process.env.STRIPE_SECRET_KEY) {
      return NextResponse.json({ error: "Stripe not configured" }, { status: 500 });
    }

    const body = await request.json();
    const { djId, amount, songTitle, artist, comment, patronId } = body;

    if (!djId || !amount || amount < 100) {
      return NextResponse.json({ error: "Missing djId or invalid amount" }, { status: 400 });
    }

    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const { data: dj } = await supabase
      .from("djs")
      .select("stripe_account_id, stage_name, stripe_onboarding_complete")
      .eq("id", djId)
      .single();

    if (!dj) {
      return NextResponse.json({ error: "DJ not found" }, { status: 404 });
    }

    const platformFee = Math.round(amount * 0.1);
    const djAmount = amount - platformFee;
    const hasStripe = !!(dj.stripe_account_id && dj.stripe_onboarding_complete);

    let paymentIntent;
    if (hasStripe) {
      paymentIntent = await stripe.paymentIntents.create({
        amount, currency: "usd",
        application_fee_amount: platformFee,
        transfer_data: { destination: dj.stripe_account_id },
        automatic_payment_methods: { enabled: true },
        metadata: { djId, djName: dj.stage_name || "DJ", hasPendingTransfer: "false", songTitle: songTitle || "", artist: artist || "", comment: comment || "", patronId: patronId || "" },
      });
    } else {
      paymentIntent = await stripe.paymentIntents.create({
        amount, currency: "usd",
        automatic_payment_methods: { enabled: true },
        metadata: { djId, djName: dj.stage_name || "DJ", hasPendingTransfer: "true", djAmount: djAmount.toString(), songTitle: songTitle || "", artist: artist || "", comment: comment || "", patronId: patronId || "" },
      });
    }

    return NextResponse.json({ clientSecret: paymentIntent.client_secret });
  } catch (error) {
    console.error("Payment intent error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unknown error" }, { status: 500 });
  }
}

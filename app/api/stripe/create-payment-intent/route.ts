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
      .select("stripe_account_id, stage_name, stripe_onboarding_complete, platform_fee_override")
      .eq("id", djId)
      .single();

    if (!dj) {
      return NextResponse.json({ error: "DJ not found" }, { status: 404 });
    }

    // Calculate processing fee and pass to patron
    // Formula: total = ceil((tip + 30) / (1 - 0.029)) so Stripe's cut is covered by surcharge
    const tipAmount = amount; // original tip in cents
    const feePercent = dj.platform_fee_override !== null && dj.platform_fee_override !== undefined ? dj.platform_fee_override / 100 : 0.07;
    const totalCharge = feePercent === 0 ? Math.ceil((tipAmount + 30) / (1 - 0.029)) : Math.ceil((tipAmount + 30) / (1 - 0.029));
    const processingFee = totalCharge - tipAmount;
    const platformFee = Math.round(tipAmount * feePercent);
    const djAmount = tipAmount - platformFee;
    const hasStripe = !!(dj.stripe_account_id && dj.stripe_onboarding_complete);

    let paymentIntent;
    if (hasStripe) {
      paymentIntent = await stripe.paymentIntents.create({
        amount: totalCharge, currency: "usd",
        application_fee_amount: platformFee + processingFee,
        transfer_data: { destination: dj.stripe_account_id },
        automatic_payment_methods: { enabled: true },
        capture_method: songTitle ? "manual" : "automatic",
        metadata: { djId, djName: dj.stage_name || "DJ", hasPendingTransfer: "false", tipAmount: tipAmount.toString(), processingFee: processingFee.toString(), songTitle: songTitle || "", artist: artist || "", comment: comment || "", patronId: patronId || "" },
      });
    } else {
      paymentIntent = await stripe.paymentIntents.create({
        amount: totalCharge, currency: "usd",
        automatic_payment_methods: { enabled: true },
        capture_method: songTitle ? "manual" : "automatic",
        metadata: { djId, djName: dj.stage_name || "DJ", hasPendingTransfer: "true", djAmount: djAmount.toString(), tipAmount: tipAmount.toString(), processingFee: processingFee.toString(), songTitle: songTitle || "", artist: artist || "", comment: comment || "", patronId: patronId || "" },
      });
    }

    return NextResponse.json({ clientSecret: paymentIntent.client_secret, processingFee, totalCharge });
  } catch (error) {
    console.error("Payment intent error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unknown error" }, { status: 500 });
  }
}

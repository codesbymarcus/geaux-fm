import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: NextRequest) {
  try {
    if (!process.env.STRIPE_SECRET_KEY) {
      return NextResponse.json({ error: "Stripe not configured" }, { status: 500 });
    }

    const body = await request.json();
    const { djId, amount, songTitle, artist, comment, patronId, djSlug } = body;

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
      .select("stripe_account_id, stage_name, stripe_onboarding_complete, url_slug")
      .eq("id", djId)
      .single();

    if (!dj) {
      return NextResponse.json({ error: "DJ not found" }, { status: 404 });
    }

    const platformFee = Math.round(amount * 0.1);
    const djAmount = amount - platformFee;
    const hasStripe = !!(dj.stripe_account_id && dj.stripe_onboarding_complete);

    const origin = request.headers.get("origin") || "https://thats-my-dj.vercel.app";
    const successUrl = origin + "/dj/" + (djSlug || dj.url_slug) + "?payment=success";
    const cancelUrl = origin + "/dj/" + (djSlug || dj.url_slug) + "?payment=cancel";

    const sessionParams: any = {
      mode: "payment",
      payment_method_types: ["card"],
      line_items: [{
        price_data: {
          currency: "usd",
          product_data: {
            name: "Tip for " + (dj.stage_name || "DJ"),
            description: songTitle ? "Song request: " + songTitle : "Tip",
          },
          unit_amount: amount,
        },
        quantity: 1,
      }],
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: {
        djId,
        djName: dj.stage_name || "DJ",
        songTitle: songTitle || "",
        artist: artist || "",
        comment: comment || "",
        patronId: patronId || "",
        hasPendingTransfer: hasStripe ? "false" : "true",
        djAmount: djAmount.toString(),
      },
      payment_intent_data: {
        metadata: {
          djId,
          songTitle: songTitle || "",
          artist: artist || "",
          comment: comment || "",
          patronId: patronId || "",
          hasPendingTransfer: hasStripe ? "false" : "true",
          djAmount: djAmount.toString(),
        },
      },
    };

    if (hasStripe) {
      sessionParams.payment_intent_data.application_fee_amount = platformFee;
      sessionParams.payment_intent_data.transfer_data = { destination: dj.stripe_account_id };
    }

    const session = await stripe.checkout.sessions.create(sessionParams);

    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error("Checkout session error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}

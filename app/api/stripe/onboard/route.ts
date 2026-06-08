import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: NextRequest) {
  try {
    if (!process.env.STRIPE_SECRET_KEY) {
      return NextResponse.json({ error: "Stripe not configured" }, { status: 500 });
    }

    const body = await request.json();
    const { djId, email, returnUrl } = body;

    if (!djId || !email) {
      return NextResponse.json({ error: "Missing djId or email" }, { status: 400 });
    }

    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    const { data: dj, error: fetchError } = await supabase
      .from("djs")
      .seleimport { NextRequest, NextResponse } from "next/server";
import Stripe from "   if (fetchError || !dj) {
      return NextResponse.json({ error: "DJ not found" }, { status: 404 });
    }

    let accountId = dj.stripe_account_id;

    if (!accountId) {
      const account = await stripe.accounts.create({
        type: "express",
        email: email,
        business_type: "individual",
        capabilities: {
          card_payments: { requested: true },
          transfers: { requested: true },
        },
        business_profile: {
          name: dj.stage_name || "DJ",
          product_description: "Music DJ services and live performances",
          mcc: "7929",
        },
      });

      accountId = account.id;

      const { error: updateError } = await supabase
        .from("djs")
        .update({ stripe_account_id: accountId })
        .eq("id", djId);

      if (updateError) {
        console.error("Failed to save Stripe account ID:", updateError);
      }
    }

    const baseUrl = returnUrl || "https://thats-my-dj.vercel.app";
    const accountLink = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: baseUrl + "/dashboard?stripe=refresh",
      return_url: baseUrl + "/dashboard?stripe=success",
      type: "account_onboarding",
    });

    return NextResponse.json({
      success: true,
      onboardingUrl: accountLink.url,
      accountId: accountId,
    });
  } catch (error) {
    console.error("Stripe onboarding error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}

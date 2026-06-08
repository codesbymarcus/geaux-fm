import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

export async function GET(request: NextRequest) {
  try {
    if (!process.env.STRIPE_SECRET_KEY) {
      return NextResponse.json({ er  r: "Stripe not configured" }, { status: 500 });
    }

    const djId = request.nextUrl.searchParams.get("djId");
    if (!djId) {
      return NextResponse.json({ error: "Missing djId" }, { status: 400 });
    }

    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    const { data: dj } = await supabase
      .from("djs")
      .select("stripe_account_id")
      .eq("id", djId)
      .single();

    if (!dj || !dj.stripe_account_id) {
      return NextResponse.json({
        connected: false,
        onboardingComplete: false,
        payoutsEnabled: false,
      });
    }

    const account = await stripe.accounts.retrieve(dj.stripe_account_id);

    const onboardingComplete = account.details_submitted;
    const payoutsEnabled = account.payouts_enabled;

    await supabase
      .from("djs")
      .update({
        stripe_onboarding_complete: onboardingComplete,
        stripe_payouts_enabled: payoutsEnabled,
      })
      .eq("id", djId);

    return NextResponse.json({
      connected: true,
      onboardingComplete,
      payoutsEnabled,
      requirementsPending: account.requirements?.currently_due || [],
    });
  } catch (error) {
    console.error("Status check error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}

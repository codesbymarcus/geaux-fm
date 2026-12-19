import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { adminClient, requireUser } from "../../../lib/server-auth";

export async function POST(request: NextRequest) {
  try {
    if (!process.env.STRIPE_SECRET_KEY) {
      return NextResponse.json({ error: "Stripe not configured" }, { status: 500 });
    }
    // The service role key bypasses RLS. Never degrade to the anon key.
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      console.error("Stripe onboarding error: SUPABASE_SERVICE_ROLE_KEY is not set");
      return NextResponse.json({ error: "Server not configured" }, { status: 500 });
    }

    const user = await requireUser(request);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // The DJ and the email come from the session. Any djId or email in the body is ignored.
    const djId = user.id;
    const email = user.email;
    if (!email) {
      return NextResponse.json({ error: "Account has no email" }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    const returnUrl = body?.returnUrl;

    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const supabase = adminClient();

    const { data: dj, error: fetchError } = await supabase
      .from("djs")
      .select("id, stage_name, stripe_account_id")
      .eq("id", djId)
      .single();

    if (fetchError || !dj) {
      return NextResponse.json({ error: "DJ not found" }, { status: 404 });
    }

    // An existing connected account is never replaced. The caller can only
    // resume onboarding on the account already attached to their own row.
    let accountId: string | null = dj.stripe_account_id;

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
        metadata: { djId },
      });

      // Only write if the row still has no account, so a concurrent request
      // cannot overwrite one that was just saved.
      const { data: saved, error: updateError } = await supabase
        .from("djs")
        .update({ stripe_account_id: account.id })
        .eq("id", djId)
        .is("stripe_account_id", null)
        .select("id");

      if (updateError || !saved || saved.length === 0) {
        console.error("Failed to save Stripe account ID:", updateError);
        return NextResponse.json(
          { error: "Could not save Stripe account. Please try again." },
          { status: 409 }
        );
      }
      accountId = account.id;
    }

    const baseUrl = returnUrl || "https://geaux.fm";
    const accountLink = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: baseUrl + "/dashboard?stripe=refresh",
      return_url: baseUrl + "/dashboard?stripe=success",
      type: "account_onboarding",
    });

    return NextResponse.json({
      success: true,
      onboardUrl: accountLink.url,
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

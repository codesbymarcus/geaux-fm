import { NextResponse } from "next/server";
import Stripe from "stripe";

export async function GET() {
  try {
    if (!process.env.STRIPE_SECRET_KEY) {
      return NextResponse.json({ error: "STRIPE_SECRET_KEY not set" }, { status: 500 });
    }

    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const account = await stripe.accounts.retrieve();

    return NextResponse.json({
      success: true,
      account_id: account.id,
      country: account.country,
      business_name: account.business_profile?.name || "Not set",
      message: "Stripe is connected! 🎉",
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}

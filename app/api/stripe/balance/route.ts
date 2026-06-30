import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: NextRequest) {
  try {
    const { djId } = await request.json();
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
    const { data: dj } = await supabase.from("djs").select("stripe_account_id").eq("id", djId).single();
    if (!dj?.stripe_account_id) return NextResponse.json({ error: "No Stripe account" }, { status: 400 });

    const balance = await stripe.balance.retrieve(
      undefined,
      { stripeAccount: dj.stripe_account_id }
    );

    const available = balance.available.reduce((sum, b) => sum + b.amount, 0);
    const pending = balance.pending.reduce((sum, b) => sum + b.amount, 0);

    return NextResponse.json({
      available,
      pending,
      currency: balance.available[0]?.currency || "usd",
    });
  } catch (error) {
    console.error("Balance fetch error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

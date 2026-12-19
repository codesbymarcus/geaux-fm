import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { adminClient, requireUser } from "../../../lib/server-auth";

export async function POST(request: NextRequest) {
  const user = await requireUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    // The DJ comes from the session. Any djId in the body is ignored.
    const djId = user.id;
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
    const supabase = adminClient();
    const { data: dj } = await supabase.from("djs").select("stripe_account_id").eq("id", djId).single();
    if (!dj?.stripe_account_id) return NextResponse.json({ error: "No Stripe account" }, { status: 400 });

    // Accounts created by the onboard route are stamped with their owner.
    // If the stamp names someone else, this row points at an account the
    // caller does not own.
    const account = await stripe.accounts.retrieve(dj.stripe_account_id);
    const owner = account.metadata?.djId;
    if (owner && owner !== djId) {
      console.error("Express login refused: account", account.id, "belongs to", owner, "not", djId);
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const loginLink = await stripe.accounts.createLoginLink(dj.stripe_account_id);
    return NextResponse.json({ url: loginLink.url });
  } catch (error) {
    console.error("Express login error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

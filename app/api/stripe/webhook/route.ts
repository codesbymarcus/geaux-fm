import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: NextRequest) {
  if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Stripe not configured" }, { status: 500 });
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const body = await request.text();
  const sig = request.headers.get("stripe-signature")!;

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err) {
    console.error("Webhook signature failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const djId = session.metadata?.djId;
        const songTitle = session.metadata?.songTitle;
        const artist = session.metadata?.artist || null;
        const comment = session.metadata?.comment || null;
        const patronId = session.metadata?.patronId || null;
        const tipAmount = (session.amount_total || 0) / 100;

        if (djId && songTitle) {
          await supabase.from("song_requests").insert({
            dj_id: djId,
            status: "pending",
            tip_amount: tipAmount,
            song_title: songTitle,
            artist: artist,
            comment: comment,
            patron_id: patronId || null,
          });
        }
        break;
      }

      case "payment_intent.amount_capturable_updated": {
        const piAuth = event.data.object as Stripe.PaymentIntent;
        const authDjId = piAuth.metadata?.djId;
        if (authDjId) {
          const songTitle = piAuth.metadata?.songTitle;
          const artist = piAuth.metadata?.artist || null;
          const comment = piAuth.metadata?.comment || null;
          const patronId = piAuth.metadata?.patronId || null;
          if (songTitle) {
            await supabase.from("song_requests").insert({
              dj_id: authDjId,
              status: "pending",
              tip_amount: parseInt(piAuth.metadata?.tipAmount || String(piAuth.amount)) / 100,
              song_title: songTitle,
              artist: artist,
              comment: comment,
              patron_id: patronId || null,
              stripe_payment_intent_id: piAuth.id,
            });

            // Send push notification to DJ
            const tipAmt2 = parseInt(piAuth.metadata?.tipAmount || String(piAuth.amount)) / 100;
            const pushTitle = "New Song Request" + (tipAmt2 > 0 ? " + $" + tipAmt2.toFixed(2) + " tip" : "");
            const pushBody = songTitle + (artist ? " by " + artist : "");
            try {
              await fetch(new URL("/api/push", "https://geaux.fm").toString(), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ djId: authDjId, title: pushTitle, body: pushBody }),
              });
            } catch {}
          }
        }
        break;
      }

      case "payment_intent.succeeded": {
        const pi = event.data.object as Stripe.PaymentIntent;
        const djId = pi.metadata?.djId;
        const hasPendingTransfer = pi.metadata?.hasPendingTransfer === "true";
        const djAmount = parseInt(pi.metadata?.djAmount || "0");

        if (djId) {
          // Log tip to tips table — use original tip amount, not total charge
          const tipAmt = parseInt(pi.metadata?.tipAmount || String(pi.amount));
          const platformFee = Math.round(tipAmt * 0.07);
          await supabase.from("tips").insert({
            dj_id: djId,
            amount: tipAmt,
            platform_fee: platformFee,
            dj_payout: tipAmt - platformFee,
            stripe_payment_intent_id: pi.id,
            status: "completed",
            patron_id: pi.metadata?.patronId || null,
          });

          // If DJ had no Stripe account, log pending transfer
          if (hasPendingTransfer && djAmount > 0) {
            await supabase.from("pending_transfers").insert({
              dj_id: djId,
              stripe_payment_intent_id: pi.id,
              amount: pi.amount,
              dj_amount: djAmount,
              currency: pi.currency,
              status: "pending",
            });
          }
        }
        break;
      }

      case "account.updated": {
        const account = event.data.object as Stripe.Account;
        const onboardingComplete = account.details_submitted;
        const payoutsEnabled = account.payouts_enabled;

        // Update DJ stripe status
        await supabase
          .from("djs")
          .update({
            stripe_onboarding_complete: onboardingComplete,
            stripe_payouts_enabled: payoutsEnabled,
          })
          .eq("stripe_account_id", account.id);

        // If onboarding just completed, process pending transfers
        if (onboardingComplete && payoutsEnabled) {
          const { data: dj } = await supabase
            .from("djs")
            .select("id")
            .eq("stripe_account_id", account.id)
            .single();

          if (dj) {
            const { data: pending } = await supabase
              .from("pending_transfers")
              .select("*")
              .eq("dj_id", dj.id)
              .eq("status", "pending");

            if (pending && pending.length > 0) {
              for (const transfer of pending) {
                try {
                  await stripe.transfers.create({
                    amount: transfer.dj_amount,
                    currency: transfer.currency,
                    destination: account.id,
                    source_transaction: undefined,
                    metadata: {
                      djId: dj.id,
                      pendingTransferId: transfer.id,
                    },
                  });

                  await supabase
                    .from("pending_transfers")
                    .update({ status: "transferred", transferred_at: new Date().toISOString() })
                    .eq("id", transfer.id);
                } catch (transferErr) {
                  console.error("Transfer failed for", transfer.id, transferErr);
                  await supabase
                    .from("pending_transfers")
                    .update({ status: "failed" })
                    .eq("id", transfer.id);
                }
              }
            }
          }
        }
        break;
      }
    }
  } catch (err) {
    console.error("Webhook handler error:", err);
  }

  return NextResponse.json({ received: true });
}

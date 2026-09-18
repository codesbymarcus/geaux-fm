"use client";
import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, ExpressCheckoutElement, PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!);
const BRAND = "#0097A7";

function CheckoutForm({ amount, djName, djSlug, djId, onCancel, totalCharge, songTitle, artist, tipOnly }: {
  amount: number; djName: string; djSlug: string; djId: string; onCancel: () => void; totalCharge: number; songTitle: string; artist: string; tipOnly: boolean;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const [processing, setProcessing] = useState(false);
  const [showTipThanks, setShowTipThanks] = useState(false);
  const [error, setError] = useState("");

  const handleExpressCheckout = async (event: any) => {
    if (!stripe || !elements) return;
    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: window.location.origin + (tipOnly ? "/dj/" + djSlug : "/request/status?dj=" + djSlug + "&djName=" + encodeURIComponent(djName) + "&song=" + encodeURIComponent(songTitle) + "&artist=" + encodeURIComponent(artist) + "&tip=" + amount) },
      redirect: "if_required",
    });
    if (error) {
      event.paymentFailed({ reason: "fail" });
      setError(error.message || "Payment failed");
    } else {
      tipOnly ? (() => { setShowTipThanks(true); if (djId) { fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ djId, title: "New Tip!", body: "$" + amount + " tip received" }) }).catch(() => {}); } setTimeout(() => { window.location.href = "/dj/" + djSlug; }, 3500); })() : router.push("/request/status?dj=" + djSlug + "&djName=" + encodeURIComponent(djName) + "&song=" + encodeURIComponent(songTitle) + "&artist=" + encodeURIComponent(artist) + "&tip=" + amount);
    }
  };

  const handlePay = async () => {
    if (!stripe || !elements) return;
    setProcessing(true);
    const { error: submitError } = await elements.submit();
    if (submitError) { setError(submitError.message || "Payment failed"); setProcessing(false); return; }
    const { error: confirmError } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: window.location.origin + (tipOnly ? "/dj/" + djSlug : "/request/status?dj=" + djSlug + "&djName=" + encodeURIComponent(djName) + "&song=" + encodeURIComponent(songTitle) + "&artist=" + encodeURIComponent(artist) + "&tip=" + amount) },
      redirect: "if_required",
    });
    if (confirmError) { setError(confirmError.message || "Payment failed"); setProcessing(false); }
    else { tipOnly ? (() => { setShowTipThanks(true); if (djId) { fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ djId, title: "New Tip!", body: "$" + amount + " tip received" }) }).catch(() => {}); } setTimeout(() => { window.location.href = "/dj/" + djSlug; }, 3500); })() : router.push("/request/status?dj=" + djSlug + "&djName=" + encodeURIComponent(djName) + "&song=" + encodeURIComponent(songTitle) + "&artist=" + encodeURIComponent(artist) + "&tip=" + amount); }
  };

  return (
    <div className="space-y-5">
      {showTipThanks && (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black">
          <style>{"@keyframes money-fall { 0% { transform: translateY(-30px) rotate(0deg); opacity: 1; } 100% { transform: translateY(100vh) rotate(720deg); opacity: 0; } }"}</style>
          {Array.from({ length: 30 }, (_, i) => (
            <span key={i} style={{ position: "absolute", top: "-30px", left: Math.random() * 100 + "%", fontSize: "24px", animation: "money-fall " + (1.5 + Math.random() * 2.5) + "s linear " + (Math.random() * 0.8) + "s forwards" }}>
              {["💵", "💰", "🤑", "💲"][Math.floor(Math.random() * 4)]}
            </span>
          ))}
          <div className="text-center z-10">
            <p className="text-5xl mb-4">🎧</p>
            <h2 className="text-2xl font-black text-white mb-2">Thank you!</h2>
            <p className="text-sm text-gray-400">Thanks for showing {djName} some love</p>
          </div>
        </div>
      )}
      <ExpressCheckoutElement
        onConfirm={handleExpressCheckout}
        options={{ buttonHeight: 50, paymentMethods: { applePay: "always", googlePay: "always", link: "never", amazonPay: "never" } }}
      />
      <div className="flex items-center gap-3 my-2">
        <div className="flex-1 h-px bg-white/10" />
        <span className="text-xs text-gray-600 uppercase tracking-widest">or pay with card</span>
        <div className="flex-1 h-px bg-white/10" />
      </div>
      <PaymentElement options={{ layout: "tabs", wallets: { applePay: "never", googlePay: "never" } }} />
      {error && <p className="text-red-400 text-sm">{error}</p>}
      <button onClick={handlePay} disabled={processing}
        className="w-full py-4 rounded-2xl font-black tracking-widest text-white text-sm transition disabled:opacity-50"
        style={{ background: processing ? "rgba(0,151,167,0.5)" : BRAND }}>
        {processing ? "PROCESSING..." : "PAY $" + (totalCharge > 0 ? (totalCharge / 100).toFixed(2) : amount)}
      </button>
      <button onClick={onCancel}
        className="w-full py-3 text-xs font-black tracking-widest uppercase text-gray-600 transition hover:text-white">
        Cancel
      </button>
    </div>
  );
}

function PayPage() {
  const params = useSearchParams();
  const router = useRouter();
  const djId = params.get("djId") || "";
  const djName = params.get("djName") || "DJ";
  const djSlug = params.get("djSlug") || "";
  const songTitle = params.get("song") || "";
  const tipOnly = params.get("tipOnly") === "true";
  const artist = params.get("artist") || "";
  const amount = parseInt(params.get("amount") || "0");
  const comment = params.get("comment") || "";
  const patronId = params.get("patronId") || "";

  const [clientSecret, setClientSecret] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [visible, setVisible] = useState(false);
  const [processingFee, setProcessingFee] = useState(0);
  const [totalCharge, setTotalCharge] = useState(0);

  useEffect(() => {
    if (!djId || !amount) { setError("Missing payment info"); setLoading(false); return; }
    fetch("/api/stripe/create-payment-intent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ djId, djSlug, amount: amount * 100, songTitle, artist, comment, patronId }),
    })
      .then(r => r.json())
      .then(data => {
        if (data.clientSecret) { setClientSecret(data.clientSecret); setProcessingFee(data.processingFee || 0); setTotalCharge(data.totalCharge || 0); }
        else setError(data.error || "Could not start payment");
        setLoading(false);
        setTimeout(() => setVisible(true), 50);
      })
      .catch(err => { setError("Could not connect: " + err.message); setLoading(false); });
  }, []);

  const goBack = () => router.push("/dj/" + djSlug);

  return (
    <div className="min-h-screen bg-black flex flex-col" style={{ fontFamily: "Space Grotesk, sans-serif" }}>
      <div className="flex items-center justify-between px-5 pt-14 pb-4 border-b border-white/5">
        <button onClick={goBack} className="text-gray-600 hover:text-white transition">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
        </button>
        <p className="text-xs font-black uppercase tracking-widest text-gray-600">GEAUX<span style={{ color: "#0097A7" }}>.FM</span></p>
        <div style={{ width: 20 }} />
      </div>

      <div className="flex-1 flex flex-col max-w-md mx-auto w-full px-5 pt-8"
        style={{ transform: visible ? "translateY(0)" : "translateY(20px)", opacity: visible ? 1 : 0, transition: "all 0.4s ease" }}>
        <div className="mb-8">
          <p className="text-xs uppercase tracking-widest mb-2" style={{ color: BRAND }}>♪ Song Request + Tip</p>
          {songTitle && <p className="font-black text-white text-2xl mb-1">{songTitle}</p>}
          {artist && <p className="text-sm text-gray-500 mb-4">{artist}</p>}
          <div className="p-4 rounded-2xl space-y-2" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-500">Tip to <span className="text-white font-black">{djName}</span></p>
              <p className="font-black text-white text-xl">${amount}</p>
            </div>
            {processingFee > 0 && (
              <div className="flex items-center justify-between border-t border-white/5 pt-2">
                <p className="text-xs text-gray-600">Processing fee</p>
                <p className="text-xs text-gray-400">${(processingFee / 100).toFixed(2)}</p>
              </div>
            )}
            {totalCharge > 0 && (
              <div className="flex items-center justify-between border-t border-white/5 pt-2">
                <p className="text-sm text-gray-400 font-bold">Total</p>
                <p className="font-black text-white text-xl">${(totalCharge / 100).toFixed(2)}</p>
              </div>
            )}
          </div>
        </div>

        {loading && (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: BRAND, borderTopColor: "transparent" }} />
          </div>
        )}
        {error && <div className="p-4 rounded-xl" style={{ background: "rgba(248,113,113,0.1)", border: "1px solid rgba(248,113,113,0.2)" }}><p className="text-red-400 text-sm text-center">{error}</p></div>}
        {clientSecret && (
          <Elements
            key={clientSecret}
            stripe={stripePromise}
            options={{
              clientSecret,
              appearance: {
                theme: "night",
                variables: {
                  colorPrimary: BRAND,
                  colorBackground: "#0a0a0a",
                  colorText: "#ffffff",
                  colorTextSecondary: "#9CA3AF",
                  borderRadius: "12px",
                  fontFamily: "Space Grotesk, sans-serif",
                }
              }
            }}>
            <CheckoutForm amount={amount} djName={djName} djSlug={djSlug} onCancel={goBack} totalCharge={totalCharge} songTitle={songTitle} artist={artist} tipOnly={tipOnly} djId={djId} />
          </Elements>
        )}
      </div>
    </div>
  );
}

export default function PayPageWrapper() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "#0097A7", borderTopColor: "transparent" }} />
      </div>
    }>
      <PayPage />
    </Suspense>
  );
}

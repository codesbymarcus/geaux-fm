"use client";
import { useState } from "react";
import { loadStripe } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!);
const BRAND = "#0097A7";
const PRESET_AMOUNTS = [2, 5, 10, 20];

function CheckoutForm({ amount, djName, onSuccess, onCancel }: {
  amount: number;
  djName: string;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async () => {
    if (!stripe || !elements) return;
    setProcessing(true);
    setError("");
    const { error: submitError } = await elements.submit();
    if (submitError) {
      setError(submitError.message || "Payment failed");
      setProcessing(false);
      return;
    }
    const { error: confirmError } = await stripe.confirmPayment({
      elements,
      redirect: "if_required",
    });
    if (confirmError) {
      setError(confirmError.message || "Payment failed");
      setProcessing(false);
    } else {
      onSuccess();
    }
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <p className="text-gray-400 text-sm">
          Sending <span className="text-white font-bold">${amount}</span> to {djName}
        </p>
        <button onClick={onCancel} className="text-gray-500 hover:text-white text-2xl leading-none">×</button>
      </div>
      <PaymentElement />
      {error && <p className="text-red-400 text-xs mt-3">{error}</p>}
      <button
        onClick={handleSubmit}
        disabled={processing || !stripe}
        className="w-full mt-6 py-3 rounded font-bold tracking-wider text-white text-sm transition disabled:opacity-50"
        style={{ background: "transparent", border: "1px solid rgba(0,151,167,0.5)", color: "#0097A7" }}
      >
        {processing ? "PROCESSING..." : `TIP $${amount}`}
      </button>
    </div>
  );
}

export default function TipModal({ djId, djName, djSlug, onClose }: {
  djId: string;
  djName: string;
  djSlug?: string;
  onClose?: () => void;
}) {
  const [open, setOpen] = useState(!!onClose);
  const [amount, setAmount] = useState(10);
  const [customAmount, setCustomAmount] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [step, setStep] = useState<"amount" | "payment" | "success">("amount");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const finalAmount = customAmount ? parseInt(customAmount) : amount;

  const handleProceed = async () => {
    if (!finalAmount || finalAmount < 1) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/stripe/create-payment-intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ djId, djSlug, amount: finalAmount * 100 }),
      });
      const data = await res.json();
      if (data.clientSecret) {
        setClientSecret(data.clientSecret);
        setStep("payment");
      } else {
        setError(data.error || "Could not start payment");
      }
    } catch {
      setError("Could not connect to payment service");
    }
    setLoading(false);
  };

  const handleClose = () => {
    setOpen(false);
    setStep("amount");
    setClientSecret("");
    setCustomAmount("");
    setAmount(10);
    setError("");
    if (onClose) onClose();
  };

  const handleSuccess = () => {
    setStep("success");
  };

  const handleGoToProfile = () => {
    if (djSlug) {
      window.location.href = "/dj/" + djSlug;
    } else {
      handleClose();
    }
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="w-full font-black tracking-widest text-sm rounded-xl hover:opacity-90 transition flex items-center justify-center gap-2"
        style={{ height: "44px", background: "transparent", border: "1px solid rgba(0,151,167,0.5)", color: "white" }}
      >
        <span style={{ color: "#f87171" }}>♥</span><span style={{ color: "white" }}> TIP </span><span style={{ color: "#0097A7" }}>$</span>
      </button>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4">
      <div className="bg-black border border-white/10 rounded-2xl w-full max-w-sm p-6 max-h-[90vh] overflow-y-auto">

        {step === "amount" && (
          <div className="space-y-5">
            <div className="flex justify-between items-start pt-2">
              <div>
                <p className="text-2xl font-black text-white mb-1">Send a tip</p>
                <p className="text-sm text-gray-500">Show the DJ some love</p>
              </div>
              <button onClick={handleClose} className="text-gray-500 hover:text-white text-2xl leading-none mt-1 ml-4 flex-shrink-0">×</button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {PRESET_AMOUNTS.map((a) => (
                <button
                  key={a}
                  onClick={() => { setAmount(a); setCustomAmount(""); }}
                  className="py-5 rounded-xl font-black text-2xl transition"
                  style={{
                    background: amount === a && !customAmount ? "rgba(0,151,167,0.25)" : "rgba(0,151,167,0.08)",
                    border: "2px solid " + (amount === a && !customAmount ? BRAND : "rgba(0,151,167,0.2)"),
                    color: "white",
                    transform: amount === a && !customAmount ? "scale(1.03)" : "scale(1)",
                  }}
                >
                  ${a}
                </button>
              ))}
            </div>
            <div>
              <p className="text-xs uppercase tracking-widest text-gray-600 text-center mb-3">Custom amount</p>
              <div className="flex gap-2">
                <div className="flex-1 bg-black border border-white/10 rounded-xl flex items-center overflow-hidden">
                  <span className="pl-4 text-gray-500">$</span>
                  <input
                    type="number"
                    min="1"
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    placeholder="0"
                    className="flex-1 bg-transparent px-2 py-3 text-sm text-white focus:outline-none"
                  />
                </div>
                <button
                  onClick={handleProceed}
                  disabled={loading || !customAmount || parseFloat(customAmount) < 1}
                  className="px-5 rounded-xl font-black text-sm text-white transition disabled:opacity-30"
                  style={{ background: BRAND }}>
                  SEND
                </button>
              </div>
            </div>
            {error && <p className="text-xs text-red-400 text-center">{error}</p>}
            <button
              onClick={handleProceed}
              disabled={loading || !finalAmount || finalAmount < 1}
              className="w-full py-4 rounded-xl font-black tracking-widest text-white text-sm transition disabled:opacity-40"
              style={{ background: finalAmount >= 1 ? BRAND : "#1a1a1a", border: finalAmount >= 1 ? "none" : "1px solid rgba(255,255,255,0.05)" }}
            >
              {loading ? "PROCESSING..." : finalAmount >= 1 ? "CONTINUE — $" + finalAmount : "SELECT AN AMOUNT"}
            </button>
          </div>
        )}

        {step === "payment" && clientSecret && (
          <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 backdrop-blur-sm" onClick={handleClose} style={{ animation: "fadeIn 0.2s ease-out" }}>
            <div onClick={e => e.stopPropagation()} className="w-full sm:max-w-md rounded-t-3xl overflow-hidden" style={{ background: "#0a0a0a", maxHeight: "88vh", borderTop: "1px solid rgba(255,255,255,0.08)", animation: "slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1)" }}>
              <div className="flex flex-col items-center pt-3 pb-2">
                <div className="w-10 h-1 rounded-full" style={{ background: "rgba(255,255,255,0.2)" }} />
              </div>
              <div className="px-2 pb-2" style={{ overflowY: "auto", maxHeight: "calc(88vh - 24px)" }}>
                <EmbeddedCheckoutProvider stripe={stripePromise} options={{ clientSecret }}>
                  <EmbeddedCheckout />
                </EmbeddedCheckoutProvider>
              </div>
            </div>
          </div>
        )}

        {step === "success" && (
          <div className="text-center py-4">
            <div className="text-5xl mb-4">🎉</div>
            <h2 className="font-bold tracking-wider text-lg mb-2">TIP SENT!</h2>
            <p className="text-gray-400 text-sm mb-6">
              ${finalAmount} sent to {djName}. Keep the vibes going!
            </p>
            <button
              onClick={handleGoToProfile}
              className="w-full px-6 py-3 rounded font-bold tracking-wider text-white text-sm mb-2"
              style={{ background: BRAND }}
            >
              {djSlug ? "GO TO DJ PAGE →" : "CLOSE"}
            </button>
            {djSlug && (
              <button
                onClick={handleClose}
                className="w-full py-2 text-gray-500 text-xs hover:text-gray-300 transition"
              >
                Stay here
              </button>
            )}
          </div>
        )}

      </div>
    </div>
  );
}

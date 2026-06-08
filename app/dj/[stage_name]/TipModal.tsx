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
const BRAND = "#00897B";
const PRESET_AMOUNTS = [5, 10, 20, 50];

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
      <p className="text-center text-gray-400 text-sm mb-6">
        Sending <span className="text-white font-bold">${amount}</span> tip to {djName}
      </p>
      <PaymentElement />
      {error && <p className="text-red-400 text-xs mt-3">{error}</p>}
      <button
        onClick={handleSubmit}
        disabled={processing || !stripe}
        className="w-full mt-6 py-3 rounded font-bold tracking-wider text-white text-sm transition disabled:opacity-50"
        style={{ background: BRAND }}
      >
        {processing ? "PROCESSING..." : `TIP $${amount}`}
      </button>
      <button
        onClick={onCancel}
        className="w-full mt-2 py-2 text-gray-500 text-xs hover:text-gray-300 transition"
      >
        Cancel
      </button>
    </div>
  );
}

export default function TipModal({ djId, djName, onClose }: {
  djId: string;
  djName: string;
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
        body: JSON.stringify({ djId, amount: finalAmount * 100 }),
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

  if (!open && !onClose) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 px-6 py-3 rounded-full font-bold tracking-wider text-white text-sm transition hover:opacity-90"
        style={{ background: BRAND }}
      >
        ♡ TIP
      </button>
    );
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4">
      <div className="bg-zinc-900 border border-white/10 rounded-2xl w-full max-w-sm p-6 max-h-[90vh] overflow-y-auto">
        {step === "amount" && (
          <>
            <h2 className="text-center font-bold tracking-wider text-lg mb-1">TIP THE DJ</h2>
            <p className="text-center text-gray-500 text-xs mb-6">{djName}</p>
            <div className="grid grid-cols-4 gap-2 mb-4">
              {PRESET_AMOUNTS.map((a) => (
                <button
                  key={a}
                  onClick={() => { setAmount(a); setCustomAmount(""); }}
                  className="py-2 rounded text-sm font-bold transition border"
                  style={{
                    background: amount === a && !customAmount ? BRAND : "transparent",
                    borderColor: amount === a && !customAmount ? BRAND : "rgba(255,255,255,0.1)",
                    color: "white",
                  }}
                >
                  ${a}
                </button>
              ))}
            </div>
            <input
              type="number"
              placeholder="Custom amount"
              value={customAmount}
              onChange={(e) => setCustomAmount(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded px-3 py-2 text-white text-sm mb-4 outline-none focus:border-white/30"
            />
            {error && <p className="text-red-400 text-xs mb-3">{error}</p>}
            <button
              onClick={handleProceed}
              disabled={loading || !finalAmount || finalAmount < 1}
              className="w-full py-3 rounded font-bold tracking-wider text-white text-sm transition disabled:opacity-50"
              style={{ background: BRAND }}
            >
              {loading ? "LOADING..." : `CONTINUE — $${finalAmount}`}
            </button>
            <button
              onClick={handleClose}
              className="w-full mt-2 py-2 text-gray-500 text-xs hover:text-gray-300 transition"
            >
              Cancel
            </button>
          </>
        )}

        {step === "payment" && clientSecret && (
          <Elements
            stripe={stripePromise}
            options={{
              clientSecret,
              appearance: { theme: "night", variables: { colorPrimary: BRAND } },
            }}
          >
            <CheckoutForm
              amount={finalAmount}
              djName={djName}
              onSuccess={() => setStep("success")}
              onCancel={handleClose}
            />
          </Elements>
        )}

        {step === "success" && (
          <div className="text-center py-4">
            <div className="text-5xl mb-4">🎉</div>
            <h2 className="font-bold tracking-wider text-lg mb-2">TIP SENT!</h2>
            <p className="text-gray-400 text-sm mb-6">
              ${finalAmount} sent to {djName}. Keep the vibes going!
            </p>
            <button
              onClick={handleClose}
              className="px-6 py-2 rounded font-bold tracking-wider text-white text-sm"
              style={{ background: BRAND }}
            >
              CLOSE
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

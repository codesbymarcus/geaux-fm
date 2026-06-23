"use client";
import { useState, useEffect, memo } from "react";
import { createPortal } from "react-dom";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || "pk_test_51TfS70RwWJNCIG1xdXytjicYqJArCrMUNBWI0L1YMjF8VzxuAqUxBzz5pyBgXT32yI2UqctPuoYRbVR3A1AweaYi00G6fUswkF");
const BRAND = "#0097A7";

function CardForm({ amount, djName, onSuccess, onCancel }: { amount: number; djName: string; onSuccess: () => void; onCancel: () => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async () => {
    if (!stripe || !elements) return;
    setProcessing(true);
    const { error: se } = await elements.submit();
    if (se) { setError(se.message || "Payment failed"); setProcessing(false); return; }
    const { error: ce } = await stripe.confirmPayment({ elements, redirect: "if_required" });
    if (ce) { setError(ce.message || "Payment failed"); setProcessing(false); }
    else { onSuccess(); }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center mb-2">
        <p className="font-black text-white text-sm">${amount} tip → {djName}</p>
        <button onClick={onCancel} className="text-gray-500 hover:text-white text-xl leading-none">×</button>
      </div>
      <PaymentElement options={{ layout: "tabs" }} />
      {error && <p className="text-red-400 text-xs">{error}</p>}
      <button onClick={handleSubmit} disabled={processing}
        className="w-full py-4 rounded-xl font-black tracking-widest text-white text-sm transition disabled:opacity-50"
        style={{ background: BRAND }}>
        {processing ? "PROCESSING..." : "TIP $" + amount}
      </button>
    </div>
  );
}

interface PaymentModalProps {
  clientSecret: string;
  amount: number;
  djName: string;
  onSuccess: () => void;
  onCancel: () => void;
}

const PaymentModal = memo(function PaymentModal({ clientSecret, amount, djName, onSuccess, onCancel }: PaymentModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);
  if (!mounted || !clientSecret) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-end justify-center bg-black/70 backdrop-blur-sm"
      data-payment-modal="true"
      onClick={onCancel}
      style={{ animation: "fadeInPortal 0.2s ease-out" }}>
      <style>{`
        @keyframes fadeInPortal { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideUpPortal { from { transform: translateY(100%); } to { transform: translateY(0); } }
      `}</style>
      <div onClick={e => e.stopPropagation()}
        className="w-full sm:max-w-md rounded-t-3xl overflow-hidden"
        style={{ background: "#0a0a0a", maxHeight: "88vh", borderTop: "1px solid rgba(255,255,255,0.08)", animation: "slideUpPortal 0.3s cubic-bezier(0.16, 1, 0.3, 1)" }}>
        <div className="flex flex-col items-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full" style={{ background: "rgba(255,255,255,0.2)" }} />
        </div>
        <div className="p-5" style={{ overflowY: "auto", maxHeight: "calc(88vh - 24px)" }}>
          <Elements
            key={clientSecret}
            stripe={stripePromise}
            options={{ clientSecret, appearance: { theme: "night", variables: { colorPrimary: BRAND, colorBackground: "#0a0a0a", colorText: "#ffffff", borderRadius: "12px" } } }}>
            <CardForm amount={amount} djName={djName} onSuccess={onSuccess} onCancel={onCancel} />
          </Elements>
        </div>
      </div>
    </div>,
    document.body
  );
});

export default PaymentModal;

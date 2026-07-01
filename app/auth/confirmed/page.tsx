"use client";

import { useEffect } from "react";
import { supabase } from "../../lib/supabase";

export default function ConfirmedPage() {
  useEffect(() => {
    async function handleConfirm() {
      const params = new URLSearchParams(window.location.search);
      const token_hash = params.get("token_hash");
      const type = params.get("type");

      if (token_hash && type) {
        await supabase.auth.verifyOtp({ token_hash, type: type as any });
      }

      // Sign out the browser session so they must sign in fresh
      await supabase.auth.signOut();

      window.location.href = "/signin?confirmed=true";
    }
    handleConfirm();
  }, []);

  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center">
      <p className="text-sm text-gray-400">Confirming your email...</p>
    </div>
  );
}

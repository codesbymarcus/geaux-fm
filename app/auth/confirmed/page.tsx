"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

export default function ConfirmedPage() {
  const [status, setStatus] = useState("Confirming your email...");

  useEffect(() => {
    async function handleConfirm() {
      const params = new URLSearchParams(window.location.search);
      const token_hash = params.get("token_hash");
      const type = params.get("type");

      // Verify the email
      if (token_hash && type) {
        const { error } = await supabase.auth.verifyOtp({ token_hash, type: type as any });
        if (error) {
          setStatus("Confirmation failed. Please try signing up again.");
          return;
        }
      }

      // Get the now-authenticated user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setStatus("Something went wrong. Please sign in.");
        setTimeout(() => { window.location.href = "/signin"; }, 2000);
        return;
      }

      // Check if profile row already exists
      const { data: djRow } = await supabase.from("djs").select("id").eq("id", user.id).single();
      if (djRow) {
        const { data: fullDj } = await supabase.from("djs").select("url_slug").eq("id", user.id).single();
        window.location.href = fullDj?.url_slug ? "/dashboard" : "/setup";
        return;
      }
      const { data: patronRow } = await supabase.from("patrons").select("id").eq("id", user.id).single();
      if (patronRow) {
        window.location.href = "/patron-home";
        return;
      }

      // No profile row — create one from signup metadata
      const meta = user.user_metadata || {};
      const role = meta.role || "patron";
      const name = meta.display_name || "User";

      if (role === "dj") {
        const { error: insertErr } = await supabase.from("djs").insert({ id: user.id, stage_name: name });
        if (insertErr) {
          setStatus("Error creating profile: " + insertErr.message);
          return;
        }
        window.location.href = "/setup";
      } else {
        const { error: insertErr } = await supabase.from("patrons").insert({ id: user.id, display_name: name });
        if (insertErr) {
          setStatus("Error creating profile: " + insertErr.message);
          return;
        }
        window.location.href = "/patron-home";
      }
    }
    handleConfirm();
  }, []);

  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center">
      <div className="text-center">
        <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: "rgba(0,151,167,0.15)" }}>
          <span className="text-2xl">✉️</span>
        </div>
        <p className="text-sm text-gray-400">{status}</p>
      </div>
    </div>
  );
}

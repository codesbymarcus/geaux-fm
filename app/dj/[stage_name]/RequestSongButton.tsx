"use client";

import { useState } from "react";
import RequestModal from "../../components/RequestModal";

export default function RequestSongButton({ djId, djName, djSlug }: { djId: string; djName: string; djSlug: string }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="w-full font-black tracking-widest text-sm py-4 rounded-xl hover:opacity-90 transition flex items-center justify-center gap-2" style={{ background: "#00897B", color: "white" }}
      >
        <span style={{ color: "black" }}>♪</span> REQUEST A SONG
      </button>

      {isOpen && (
        <RequestModal
          djId={djId}
          djName={djName}
          djSlug={djSlug}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  );
}

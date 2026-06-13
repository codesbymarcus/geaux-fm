"use client";

import { useState } from "react";
import RequestModal from "../../components/RequestModal";

export default function RequestSongButton({ djId, djName, djSlug }: { djId: string; djName: string; djSlug: string }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="w-full bg-white text-black font-bold tracking-wider text-sm py-5 rounded hover:bg-gray-200 transition"
      >
        REQUEST A SONG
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

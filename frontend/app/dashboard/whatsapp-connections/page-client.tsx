"use client";

import { useState } from "react";
import { ArrowLeft, Cloud, QrCode } from "lucide-react";
import QrConnectionPanel from "@/components/whatsapp/qr-connection-panel";

type Method = "api" | "qr";

export default function WhatsAppConnectionsPage() {
  const [method, setMethod] = useState<Method | null>(null);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">
          WhatsApp Connections
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Choose how to connect your WhatsApp account.
        </p>
      </div>

      {!method ? (
        <div className="grid gap-4 md:grid-cols-2">
          <button
            onClick={() => setMethod("api")}
            className="rounded-xl border bg-white p-6 text-left hover:border-[#00BF83]"
          >
            <Cloud className="mb-4 size-8 text-[#00BF83]" />
            <h2 className="font-semibold">Meta Cloud API</h2>
            <p className="mt-2 text-sm text-gray-500">
              Connect through the official WhatsApp Business API.
            </p>
          </button>

          <button
            onClick={() => setMethod("qr")}
            className="rounded-xl border bg-white p-6 text-left hover:border-[#00BF83]"
          >
            <QrCode className="mb-4 size-8 text-[#00BF83]" />
            <h2 className="font-semibold">Scan QR Code</h2>
            <p className="mt-2 text-sm text-gray-500">
              Connect through WhatsApp Linked Devices.
            </p>
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          <button
            onClick={() => setMethod(null)}
            className="inline-flex items-center gap-2 text-sm text-gray-600"
          >
            <ArrowLeft className="size-4" />
            Change connection method
          </button>

          {method === "qr" ? (
            <QrConnectionPanel />
          ) : (
            <div className="rounded-xl border bg-white p-6">
              <h2 className="font-semibold">Meta Cloud API</h2>
              <p className="mt-2 text-sm text-gray-500">
                Organization API onboarding will be connected here.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

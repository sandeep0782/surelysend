"use client";

import { Suspense, useState } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, Cloud, QrCode } from "lucide-react";
import MetaOnboardingPage from "@/app/admin/meta-onboarding/page-client";
import QrConnectionPanel from "@/components/whatsapp/qr-connection-panel";

type ConnectionMethod = "api" | "qr";

function OrganizationWhatsAppContent() {
  const { id } = useParams<{ id: string }>();
  const [method, setMethod] = useState<ConnectionMethod | null>(null);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">
          WhatsApp Connections
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Connect WhatsApp using Meta Cloud API or QR Code.
        </p>
      </div>

      {!method ? (
        <div className="grid gap-4 md:grid-cols-2">
          <button
            onClick={() => setMethod("api")}
            className="rounded-xl border bg-white p-6 text-left transition hover:border-green-500"
          >
            <Cloud className="mb-4 size-8 text-green-600" />
            <h2 className="font-semibold">Meta Cloud API</h2>
            <p className="mt-2 text-sm text-gray-500">
              Official WhatsApp Business API for campaigns,
              templates and messaging.
            </p>
            <span className="mt-4 inline-block text-sm font-medium text-green-700">
              Connect via API
            </span>
          </button>

          <button
            onClick={() => setMethod("qr")}
            className="rounded-xl border bg-white p-6 text-left transition hover:border-green-500"
          >
            <QrCode className="mb-4 size-8 text-green-600" />
            <h2 className="font-semibold">Scan QR Code</h2>
            <p className="mt-2 text-sm text-gray-500">
              Link an existing WhatsApp account using
              WhatsApp Linked Devices.
            </p>
            <span className="mt-4 inline-block text-sm font-medium text-green-700">
              Connect via QR
            </span>
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          <button
            onClick={() => setMethod(null)}
            className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="size-4" />
            Change connection method
          </button>

          {method === "api" ? (
            <MetaOnboardingPage
              key={id}
              fixedOrganizationId={id}
            />
          ) : (
            <QrConnectionPanel organizationId={id} />
          )}
        </div>
      )}
    </div>
  );
}

export default function OrganizationWhatsAppPage() {
  return (
    <Suspense fallback={<div className="p-6">Loading...</div>}>
      <OrganizationWhatsAppContent />
    </Suspense>
  );
}

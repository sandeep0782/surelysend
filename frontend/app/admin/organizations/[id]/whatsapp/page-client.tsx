"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import MetaOnboardingPage from "@/app/admin/meta-onboarding/page-client";

function OrganizationWhatsAppContent() {
  const { id } = useParams<{ id: string }>();

  return <MetaOnboardingPage key={id} fixedOrganizationId={id} />;
}

export default function OrganizationWhatsAppPage() {
  return (
    <Suspense fallback={<div className="p-6">Loading WhatsApp settings...</div>}>
      <OrganizationWhatsAppContent />
    </Suspense>
  );
}

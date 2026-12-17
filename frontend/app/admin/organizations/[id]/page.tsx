export const instant = false;


import { Suspense } from "react";
import OrganizationDetailsClient from "./organization-details-client";

function OrganizationDetailsSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="h-4 w-40 animate-pulse rounded bg-[#EAEAEE]" />

      <div className="space-y-3">
        <div className="h-8 w-64 animate-pulse rounded bg-[#EAEAEE]" />
        <div className="h-4 w-48 animate-pulse rounded bg-[#F0F0F2]" />
      </div>

      <div className="rounded-lg border border-[#EAEAEE] bg-white p-6">
        <div className="space-y-6">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="grid gap-4 sm:grid-cols-[220px_1fr]"
            >
              <div className="h-4 w-32 animate-pulse rounded bg-[#F0F0F2]" />
              <div className="h-4 w-48 animate-pulse rounded bg-[#F0F0F2]" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function OrganizationDetailsPage() {
  return (
    <Suspense fallback={<OrganizationDetailsSkeleton />}>
      <OrganizationDetailsClient />
    </Suspense>
  );
}

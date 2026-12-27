"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { organizationApi, type Organization } from "@/lib/organization-api";
import { ContactPanel } from "../../../email-campaigns/page-client";

export default function EmailContactsClient() {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    organizationApi.list().then(data => {
      if (cancelled) return;
      const active = data.filter(item => item.status === "active");
      setOrganizations(active);
      if (active.length === 1) setOrganizationId(active[0]._id);
    }).catch(error => {
      if (!cancelled) setError(error instanceof Error ? error.message : "Unable to load organizations.");
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });

    return () => { cancelled = true; };
  }, []);

  return (
    <div className="space-y-5 p-6 ss-admin-page">
      <Link href="/admin/contacts" className="text-sm font-medium text-primary hover:underline">
        ← Back to Contacts
      </Link>

      <h1 className="text-2xl font-semibold">Email-only Contacts</h1>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading organizations...</p>
      ) : error ? (
        <p className="text-sm text-red-600">{error}</p>
      ) : (
        <>
          {organizations.length === 1 ? (
            <p className="text-sm">Organization: <strong>{organizations[0].name}</strong></p>
          ) : (
            <select
              className="h-9 w-full max-w-xs rounded-md border bg-background px-3 text-sm"
              value={organizationId}
              onChange={event => setOrganizationId(event.target.value)}
            >
              <option value="">Select organization</option>
              {organizations.map(item => (
                <option key={item._id} value={item._id}>{item.name}</option>
              ))}
            </select>
          )}

          {organizationId && (
            <ContactPanel key={organizationId} organizationId={organizationId} />
          )}
        </>
      )}
    </div>
  );
}

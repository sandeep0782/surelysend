"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  whatsAppAccountApi,
  type WhatsAppAccount,
} from "@/lib/whatsapp-account-api";

export default function OrganizationWhatsAppAccounts({
  organizationId,
}: {
  organizationId: string;
}) {
  const [accounts, setAccounts] = useState<WhatsAppAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    whatsAppAccountApi
      .list(organizationId)
      .then((result) => {
        if (!cancelled) setAccounts(result.accounts);
      })
      .catch((err) => {
        if (!cancelled)
          setError(err instanceof Error ? err.message : "Failed to load accounts");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  return (
    <section className="rounded-lg border border-[#EAEAEE] bg-white p-6">
      <h2 className="text-lg font-semibold">WhatsApp Accounts</h2>
      <p className="mt-1 text-sm text-gray-500">
        WhatsApp numbers linked to this organization
      </p>

      {loading && <p className="mt-4">Loading accounts...</p>}
      {error && <p className="mt-4 text-red-600">{error}</p>}

      {!loading && !error && accounts.length === 0 && (
        <p className="mt-4 text-sm text-gray-500">
          No WhatsApp accounts connected yet.
        </p>
      )}

      <div className="mt-4 space-y-3">
        {accounts.map((account) => (
          <div
            key={account._id}
            className="flex items-center justify-between rounded-md border p-4"
          >
            <div>
              <p className="font-medium">{account.name}</p>
              <p className="text-sm text-gray-500">
                {account.displayPhoneNumber}
              </p>
              <p className="text-xs text-gray-500">
                Status: {account.status}
              </p>
            </div>

            <Link
              href={`/admin/accounts/${account._id}`}
              className="text-sm text-blue-600 underline"
            >
              Manage
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}

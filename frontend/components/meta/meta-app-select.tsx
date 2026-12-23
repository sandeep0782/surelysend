"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import {
  metaAppConnectionApi,
  type MetaAppConnection,
} from "@/lib/meta-app-connection-api";

interface Props {
  organizationId: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function MetaAppSelect({
  organizationId,
  value,
  onChange,
  disabled = false,
}: Props) {
  const [apps, setApps] = useState<MetaAppConnection[]>([]);
  const [loadedOrganization, setLoadedOrganization] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    setApps([]);
    setError("");
    setLoadedOrganization("");

    if (!organizationId) {
      setLoading(false);
      return;
    }

    setLoading(true);

    metaAppConnectionApi.list(organizationId)
      .then(result => {
        if (cancelled) return;

        setApps(result.connections.filter(app => {
          const owner = typeof app.organization === "string"
            ? app.organization
            : app.organization?._id;

          return app.isActive && owner === organizationId;
        }));

        setLoadedOrganization(organizationId);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Unable to load Meta App connections.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  const availableApps =
    loadedOrganization === organizationId ? apps : [];

  return (
    <div className="space-y-2">
      <label
        htmlFor="meta-app-connection"
        className="block text-sm font-medium"
      >
        Meta App Connection *
      </label>

      <select
        id="meta-app-connection"
        value={value}
        onChange={event => onChange(event.target.value)}
        disabled={disabled || loading || !organizationId}
        required
        className="h-10 w-full rounded-md border bg-white px-3 text-sm disabled:bg-zinc-50"
      >
        <option value="">
          {!organizationId
            ? "Select organization first"
            : loading
              ? "Loading Meta Apps..."
              : "Select Meta App"}
        </option>

        {availableApps.map(app => (
          <option key={app._id} value={app._id}>
            {app.appName} ({app.metaAppId})
          </option>
        ))}
      </select>

      {error && (
        <p className="text-xs text-red-600">{error}</p>
      )}

      {!loading && !error && organizationId &&
        availableApps.length === 0 && (
          <p className="text-xs text-zinc-500">
            No active Meta Apps found.{" "}
            <Link
              href="/admin/meta-app-connections"
              className="font-medium text-green-700 underline"
            >
              Register a Meta App
            </Link>
          </p>
        )}

      <p className="text-xs text-zinc-500">
        Only active Meta Apps belonging to this organization are available.
      </p>
    </div>
  );
}

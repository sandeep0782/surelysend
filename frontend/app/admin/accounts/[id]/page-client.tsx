"use client";

import { Suspense, use, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Loader2,
  Pencil,
  RefreshCw,
  Shield,
  Smartphone,
  Trash2,
  Webhook,
  ShieldCheck,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import {
  whatsAppAccountApi,
  type WhatsAppAccount,
  type WhatsAppAccountStatus,
} from "@/lib/whatsapp-account-api";

interface PageProps {
  params: Promise<{ id: string }>;
}

const STATUS_LABELS: Record<WhatsAppAccountStatus, string> = {
  pending: "Pending",
  connected: "Connected",
  disconnected: "Disconnected",
  error: "Error",
};

const STATUS_STYLES: Record<WhatsAppAccountStatus, string> = {
  pending: "border-amber-200 bg-amber-50 text-amber-700",
  connected: "border-emerald-200 bg-emerald-50 text-emerald-700",
  disconnected: "border-zinc-200 bg-zinc-50 text-zinc-600",
  error: "border-red-200 bg-red-50 text-red-700",
};

function formatDate(value?: string | null): string {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function organizationName(account: WhatsAppAccount): string {
  if (typeof account.organization === "string") {
    return account.organization;
  }

  return account.organization?.name || "—";
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <p className="text-xs text-zinc-500">{label}</p>
      <p className="break-words text-sm font-medium text-zinc-900">{value}</p>
    </div>
  );
}

function AccountDetailsContent({ params }: PageProps) {
  const { id } = use(params);
  const router = useRouter();

  const [account, setAccount] = useState<WhatsAppAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");

  const [disconnectOpen, setDisconnectOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const [verifying, setVerifying] = useState(false);
  const [verificationMessage, setVerificationMessage] = useState("");

  const [syncingWebhook, setSyncingWebhook] = useState(false);
  const [webhookMessage, setWebhookMessage] = useState("");

  const fetchLoadAccount = useCallback((active: () => boolean = () => true) => {
    return (whatsAppAccountApi.get(id)).then(async (result: Awaited<ReturnType<typeof whatsAppAccountApi.get>>) => {
      if (!active()) return;
      setAccount(result.account);
    }).catch((err: unknown) => {
      if (!active()) return;
      setError(
        err instanceof Error ? err.message : "Unable to load WhatsApp account.",
      );
    }).finally(() => {
      if (!active()) return;
      setLoading(false);
    });
  }, [id]);

  function loadAccount() {
    setLoading(true);
    setError("");
    return fetchLoadAccount();
  }

  const [previousLoadAccountInputs, setPreviousLoadAccountInputs] = useState<readonly unknown[] | null>(null);
  const loadAccountInputs = [id];
  if (previousLoadAccountInputs === null || loadAccountInputs.some((value,index) => !Object.is(value, previousLoadAccountInputs[index]))) {
    setPreviousLoadAccountInputs(loadAccountInputs);
    setLoading(true);
    setError("");
  }

  useEffect(() => {
    let active = true;
    void fetchLoadAccount(() => active);
    return () => { active = false; };
  }, [fetchLoadAccount]);

  async function disconnectAccount() {
    if (!account || actionLoading) return;

    setActionLoading(true);
    setError("");

    try {
      const result = await whatsAppAccountApi.changeStatus(
        account._id,
        "disconnected",
      );

      setAccount(result.account);
      setDisconnectOpen(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to disconnect account.",
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function deleteAccount() {
    if (!account || actionLoading || account.status === "connected") {
      return;
    }

    setActionLoading(true);
    setError("");

    try {
      await whatsAppAccountApi.remove(account._id);
      router.replace("/admin/organizations");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete WhatsApp account.",
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function handleVerifyConnection() {
    if (!account || verifying) return;

    setVerifying(true);
    setError("");
    setVerificationMessage("");

    try {
      const result = await whatsAppAccountApi.verify(account._id);

      // Refresh the complete account record, including populated organization.
      const updated = await whatsAppAccountApi.get(account._id);

      setAccount(updated.account);
      setVerificationMessage(
        result.message || "Meta connection verified successfully.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to verify Meta WhatsApp connection.",
      );

      // Refresh to reflect the backend's latest verification status.
      try {
        const updated = await whatsAppAccountApi.get(account._id);
        setAccount(updated.account);
      } catch {
        // Preserve the original verification error.
      }
    } finally {
      setVerifying(false);
    }
  }

  async function handleSyncWebhook() {
    if (!account || syncingWebhook || verifying || actionLoading) {
      return;
    }

    setSyncingWebhook(true);
    setError("");
    setWebhookMessage("");

    try {
      const result = await whatsAppAccountApi.syncWebhook(account._id);

      // Fetch the complete account, including organization details.
      const updated = await whatsAppAccountApi.get(account._id);

      setAccount(updated.account);
      setWebhookMessage(
        result.message || "Webhook subscription synchronized successfully.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to synchronize WhatsApp webhook.",
      );
    } finally {
      setSyncingWebhook(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center gap-2 text-sm text-zinc-500">
        <Loader2 className="size-4 animate-spin" />
        Loading WhatsApp account...
      </div>
    );
  }

  if (!account) {
    return (
      <div className="w-full min-w-0 space-y-4">
        <h1 className="text-xl font-semibold text-zinc-900">
          Account not available
        </h1>

        <p className="text-sm text-red-600">
          {error || "WhatsApp account not found."}
        </p>

        <Button
          variant="outline"
          onClick={() => router.push("/admin/organizations")}
        >
          <ArrowLeft className="mr-2 size-4" />
          Back to Accounts
        </Button>
      </div>
    );
  }

  const isConnected = account.status === "connected";

  return (
    <div className="w-full min-w-0 space-y-6">
      {/* Header */}
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 mb-4"
          onClick={() => router.push("/admin/organizations")}
        >
          <ArrowLeft className="mr-2 size-4" />
          Back to WhatsApp Accounts
        </Button>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
                {account.name}
              </h1>

              <span
                className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                  STATUS_STYLES[account.status]
                }`}
              >
                {STATUS_LABELS[account.status]}
              </span>
            </div>

            <p className="mt-1 text-sm text-zinc-500">
              {account.displayPhoneNumber}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => void loadAccount()}
              disabled={actionLoading}
            >
              <RefreshCw className="mr-2 size-4" />
              Refresh
            </Button>

            <Button
              variant="outline"
              onClick={() => router.push(`/admin/accounts/${id}/edit`)}
            >
              <Pencil className="mr-2 size-4" />
              Edit Account
            </Button>

            {isConnected && (
              <Button variant="outline" onClick={() => setDisconnectOpen(true)}>
                Disconnect
              </Button>
            )}

            {!isConnected && (
              <Button
                variant="outline"
                className="text-red-600 hover:text-red-700"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="mr-2 size-4" />
                Delete
              </Button>
            )}
            <Button
              type="button"
              onClick={() => void handleVerifyConnection()}
              disabled={verifying || actionLoading}
            >
              {verifying ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  <ShieldCheck className="mr-2 size-4" />
                  Verify Connection
                </>
              )}
            </Button>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={() => void handleSyncWebhook()}
          disabled={
            syncingWebhook || verifying || actionLoading || !account.isActive
          }
        >
          {syncingWebhook ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Syncing...
            </>
          ) : (
            <>
              <Webhook className="mr-2 size-4" />
              Sync Webhook
            </>
          )}
        </Button>
      </div>

      {webhookMessage && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700"
        >
          {webhookMessage}
        </div>
      )}

      {verificationMessage && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700"
        >
          {verificationMessage}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Status Summary */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          icon={<Smartphone className="size-4" />}
          label="Connection Status"
          value={STATUS_LABELS[account.status]}
        />

        <SummaryCard
          icon={<Webhook className="size-4" />}
          label="Webhook Subscription"
          value={account.webhookSubscribed ? "Subscribed" : "Not Subscribed"}
        />

        <SummaryCard
          icon={<CheckCircle2 className="size-4" />}
          label="Account Enabled"
          value={account.isActive ? "Yes" : "No"}
        />

        <SummaryCard
          icon={<Clock3 className="size-4" />}
          label="Last Connected"
          value={formatDate(account.lastConnectedAt)}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Account Information */}
        <section className="rounded-xl border border-[#E8E8EB] bg-white p-6">
          <SectionTitle
            icon={<Smartphone className="size-4" />}
            title="WhatsApp Business Information"
          />

          <div className="grid gap-5 sm:grid-cols-2">
            <DetailRow label="Account Name" value={account.name} />
            <DetailRow
              label="Verified Business Name"
              value={account.verifiedName || "—"}
            />
            <DetailRow
              label="Display Phone Number"
              value={account.displayPhoneNumber}
            />
            <DetailRow label="Provider" value="Meta Cloud API" />
            <DetailRow
              label="Quality Rating"
              value={account.qualityRating || "Not Available"}
            />
            <DetailRow
              label="Account Status"
              value={STATUS_LABELS[account.status]}
            />
          </div>
        </section>

        {/* Meta Identifiers */}
        <section className="rounded-xl border border-[#E8E8EB] bg-white p-6">
          <SectionTitle
            icon={<Shield className="size-4" />}
            title="Meta Account Identifiers"
          />

          <div className="space-y-5">
            <DetailRow
              label="WhatsApp Business Account ID (WABA)"
              value={account.wabaId}
            />

 <DetailRow label="Phone Number ID" value={account.phoneNumberId} />

            <DetailRow
              label="Token Expiration"
              value={formatDate(account.tokenExpiresAt)}
            />

            <p className="text-xs leading-5 text-zinc-500">
              Meta access tokens are stored encrypted on the backend and are
              never displayed on this page.
            </p>
          </div>
        </section>

        {/* Organization */}
        <section className="rounded-xl border border-[#E8E8EB] bg-white p-6">
          <SectionTitle
            icon={<Building2 className="size-4" />}
            title="Organization"
          />

          <div className="space-y-5">
            <DetailRow
              label="Assigned Organization"
              value={organizationName(account)}
            />

            <DetailRow
              label="Organization Status"
              value={
                typeof account.organization === "string"
                  ? "—"
                  : account.organization?.status || "—"
              }
            />
          </div>
        </section>

        {/* Webhook Information */}
        <section className="rounded-xl border border-[#E8E8EB] bg-white p-6">
          <SectionTitle
            icon={<Webhook className="size-4" />}
            title="Webhook Information"
          />

          <div className="space-y-5">
            <DetailRow
              label="Subscription Status"
              value={
                account.webhookSubscribed ? "Subscribed" : "Not Subscribed"
              }
            />

            <DetailRow
              label="Last Verified"
              value={formatDate(account.webhookVerifiedAt)}
            />
          </div>
        </section>

        {/* Activity */}
        <section className="rounded-xl border border-[#E8E8EB] bg-white p-6 lg:col-span-2">
          <SectionTitle
            icon={<CalendarDays className="size-4" />}
            title="Account Activity"
          />

          <div className="grid gap-5 sm:grid-cols-3">
 <DetailRow label="Created" value={formatDate(account.createdAt)} />

            <DetailRow
              label="Last Updated"
              value={formatDate(account.updatedAt)}
            />

            <DetailRow
              label="Last Connected"
              value={formatDate(account.lastConnectedAt)}
            />
          </div>

          {account.lastError && (
            <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4">
              <p className="text-xs font-semibold text-red-700">
                Last Connection Error
              </p>
              <p className="mt-1 text-sm text-red-700">{account.lastError}</p>
            </div>
          )}
        </section>
      </div>

      {/* Connection Notice */}
      {!isConnected && (
        <div className="rounded-xl border border-[#E8E8EB] bg-[#FAFAFB] p-4">
          <p className="text-sm font-medium text-zinc-900">
            Meta Connection Verification Required
          </p>
          <p className="mt-1 text-xs leading-5 text-zinc-500">
            This account has not been verified as connected. Meta API credential
            verification and webhook subscription will be implemented in the
            next integration phase.
          </p>
        </div>
      )}

      {/* Disconnect Dialog */}
      <AlertDialog
        open={disconnectOpen}
        onOpenChange={(open) => {
          if (!actionLoading) setDisconnectOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Mark WhatsApp account as disconnected?
            </AlertDialogTitle>

            <AlertDialogDescription>
              This updates the account status in SurelySend. It does not revoke
              the Meta access token or remove the webhook subscription at Meta.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={actionLoading}>
              Cancel
            </AlertDialogCancel>

            <AlertDialogAction
              disabled={actionLoading}
              onClick={(event) => {
                event.preventDefault();
                void disconnectAccount();
              }}
            >
              {actionLoading ? "Updating..." : "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Dialog */}
      <AlertDialog
        open={deleteOpen}
        onOpenChange={(open) => {
          if (!actionLoading) setDeleteOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete WhatsApp account?</AlertDialogTitle>

            <AlertDialogDescription>
              This permanently deletes {account.name} from SurelySend. It does
              not delete the account from Meta. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={actionLoading}>
              Cancel
            </AlertDialogCancel>

            <AlertDialogAction
              disabled={actionLoading}
              onClick={(event) => {
                event.preventDefault();
                void deleteAccount();
              }}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {actionLoading ? "Deleting..." : "Delete Account"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function SectionTitle({
  icon,
  title,
}: {
  icon: React.ReactNode;
  title: string;
}) {
  return (
    <div className="mb-6 flex items-center gap-2">
      <span className="text-zinc-500">{icon}</span>
      <h2 className="text-sm font-semibold text-zinc-900">{title}</h2>
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-[#E8E8EB] bg-white p-5">
      <div className="flex items-center gap-2 text-zinc-500">
        {icon}
        <span className="text-sm">{label}</span>
      </div>

      <p className="mt-3 text-lg font-semibold tracking-tight text-zinc-900">
        {value}
      </p>
    </div>
  );
}

export default function WhatsAppAccountDetailsPage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[400px] items-center justify-center gap-2 text-sm text-zinc-500">
          <Loader2 className="size-4 animate-spin" />
          Loading account details...
        </div>
      }
    >
      <AccountDetailsContent params={params} />
    </Suspense>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, X } from "lucide-react";
import { organizationApi, type Organization } from "@/lib/organization-api";
import {
  createSupportTicket,
  type TicketCategory,
} from "@/lib/support-ticket-api";

const categories: { value: TicketCategory; label: string }[] = [
  { value: "whatsapp-api", label: "WhatsApp API" },
  { value: "campaign", label: "Campaign" },
  { value: "template", label: "Template" },
  { value: "message-delivery", label: "Message Delivery" },
  { value: "billing", label: "Billing" },
  { value: "account", label: "Account" },
  { value: "technical", label: "Technical" },
  { value: "other", label: "Other" },
];

export default function CreateTicket({
  onCreated,
}: {
  onCreated: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<TicketCategory>("technical");
  const [loading, setLoading] = useState(false);
  const [loadingOrganizations, setLoadingOrganizations] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;

    let active = true;

    async function loadOrganizations() {
      try {
        setLoadingOrganizations(true);
        setError("");
        const result = await organizationApi.list();
        if (active) setOrganizations(result);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load organizations"
          );
        }
      } finally {
        if (active) setLoadingOrganizations(false);
      }
    }

    void loadOrganizations();

    return () => {
      active = false;
    };
  }, [open]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!organizationId || subject.trim().length < 3 ||
        description.trim().length < 5) {
      setError("Please complete all required fields.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      await createSupportTicket({
        organizationId,
        subject: subject.trim(),
        description: description.trim(),
        category,
      });

      setOpen(false);
      setOrganizationId("");
      setSubject("");
      setDescription("");
      setCategory("technical");
      onCreated();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to create ticket"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 rounded-lg bg-[#00A878] px-4 py-2 text-sm font-semibold text-white"
      >
        <Plus className="h-4 w-4" />
        Create Ticket
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-ticket-title"
            className="w-full max-w-xl rounded-xl bg-white p-6 shadow-xl"
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 id="create-ticket-title" className="text-xl font-semibold">
                Create Support Ticket
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="rounded-lg p-2 hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <label className="block text-sm font-medium">
                Organization *
                <select
                  required
                  value={organizationId}
                  onChange={e => setOrganizationId(e.target.value)}
                  disabled={loadingOrganizations}
                  className="mt-1 w-full rounded-lg border p-3"
                >
                  <option value="">
                    {loadingOrganizations
                      ? "Loading organizations..."
                      : "Select organization"}
                  </option>
                  {organizations.map(org => (
                    <option key={org._id} value={org._id}>
                      {org.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-sm font-medium">
                Category *
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value as TicketCategory)}
                  className="mt-1 w-full rounded-lg border p-3"
                >
                  {categories.map(item => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-sm font-medium">
                Subject *
                <input
                  required
                  minLength={3}
                  maxLength={200}
                  value={subject}
                  onChange={e => setSubject(e.target.value)}
                  placeholder="Briefly describe the issue"
                  className="mt-1 w-full rounded-lg border p-3"
                />
              </label>

              <label className="block text-sm font-medium">
                Description *
                <textarea
                  required
                  minLength={5}
                  maxLength={10000}
                  rows={5}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Describe the problem in detail..."
                  className="mt-1 w-full rounded-lg border p-3"
                />
              </label>

              {error && (
                <p role="alert" className="text-sm text-red-600">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg border px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || loadingOrganizations}
                  className="flex items-center gap-2 rounded-lg bg-[#00A878] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  {loading ? "Creating..." : "Create Ticket"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Building2, Loader2, Save } from "lucide-react";

import {
  organizationApi,
  type OrganizationInput,
} from "@/lib/organization-api";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";

const initialForm: OrganizationInput = {
  name: "",
  slug: "",
  email: "",
  phone: "",
  website: "",
  address: "",
};

function makeSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function EditOrganizationClient() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;

  const [form, setForm] = useState<OrganizationInput>(initialForm);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadOrganization() {
      try {
        setLoading(true);
        setError("");

        const org = await organizationApi.get(id);

        if (!active) return;

        setForm({
          name: org.name ?? "",
          slug: org.slug ?? "",
          email: org.email ?? "",
          phone: org.phone ?? "",
          website: org.website ?? "",
          address: org.address ?? "",
        });
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load organization",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadOrganization();

    return () => {
      active = false;
    };
  }, [id]);

  function updateField<K extends keyof OrganizationInput>(
    key: K,
    value: OrganizationInput[K],
  ) {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!form.name.trim() || !form.slug.trim() || !form.email.trim()) {
      setError("Organization name, slug, and email are required.");
      return;
    }

    setSaving(true);

    try {
      await organizationApi.update(id, {
        name: form.name.trim(),
        slug: makeSlug(form.slug),
        email: form.email.trim(),
        phone: form.phone?.trim() ?? "",
        website: form.website?.trim() ?? "",
        address: form.address?.trim() ?? "",
      });

      router.push(`/admin/organizations/${id}`);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update organization",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto flex w-full max-w-7xl items-center gap-3 py-8 text-[13px] text-[#858590]">
        <Loader2 className="size-4 animate-spin" />
        Loading organization...
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      {/* Page heading */}
      <div>
        <Link
          href={`/admin/organizations/${id}`}
          className="mb-5 inline-flex items-center gap-2 text-[12px] font-medium text-[#858590] transition-colors hover:text-[#303039]"
        >
          <ArrowLeft className="size-4" />
          Back to organization details
        </Link>

        <h1 className="text-[22px] font-semibold tracking-tight text-[#25252B]">
          Edit organization
        </h1>

        <p className="mt-1 text-[13px] text-[#858590]">
          Update organization business and contact information.
        </p>
      </div>

      {/* Error message */}
      {error && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-[12px] text-red-700"
        >
          {error}
        </div>
      )}

      {/* Edit form */}
      <form onSubmit={handleSubmit} className="w-full">
        <div className="w-full overflow-hidden rounded-lg border border-[#EAEAEE] bg-white">
          {/* Section header */}
          <div className="flex items-center gap-3 border-b border-[#EAEAEE] px-5 py-4 md:px-6">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-[#EAEAEE] bg-[#F7F7F9]">
              <Building2 className="size-[17px] text-[#777783]" />
            </div>

            <div>
              <h2 className="text-[13px] font-semibold text-[#303039]">
                Organization details
              </h2>
              <p className="mt-0.5 text-[11px] text-[#92929D]">
                Basic business and contact information.
              </p>
            </div>
          </div>

          {/* Form fields */}
          <div className="grid grid-cols-1 gap-x-6 gap-y-5 p-5 md:grid-cols-2 md:p-6">
            <div className="space-y-2">
              <Label htmlFor="name">
                Organization name <span className="text-red-500">*</span>
              </Label>

              <Input
                id="name"
                required
                value={form.name}
                onChange={(event) => updateField("name", event.target.value)}
                className="h-9"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="slug">
                Workspace slug <span className="text-red-500">*</span>
              </Label>

              <Input
                id="slug"
                required
                value={form.slug}
                onChange={(event) =>
                  updateField("slug", makeSlug(event.target.value))
                }
                className="h-9"
              />

              <p className="text-[11px] text-[#92929D]">
                Unique identifier for this organization.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">
                Business email <span className="text-red-500">*</span>
              </Label>

              <Input
                id="email"
                type="email"
                required
                value={form.email}
                onChange={(event) => updateField("email", event.target.value)}
                className="h-9"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Phone number</Label>

              <Input
                id="phone"
                type="tel"
                value={form.phone ?? ""}
                onChange={(event) => updateField("phone", event.target.value)}
                placeholder="+91 9876543210"
                className="h-9"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="website">Website</Label>

              <Input
                id="website"
                type="url"
                value={form.website ?? ""}
                onChange={(event) => updateField("website", event.target.value)}
                placeholder="https://company.com"
                className="h-9"
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="address">Business address</Label>

              <Textarea
                id="address"
                value={form.address ?? ""}
                onChange={(event) => updateField("address", event.target.value)}
                placeholder="Enter business address"
                rows={3}
                className="resize-y"
              />
            </div>
          </div>

          <Separator />

          {/* Form actions */}
          <div className="flex flex-wrap items-center justify-end gap-3 bg-[#FCFCFD] px-5 py-4 md:px-6">
            <Link
              href={`/admin/organizations/${id}`}
              className={buttonVariants({
                variant: "outline",
                size: "sm",
                className: "h-9 px-4 text-[12px]",
              })}
            >
              Cancel
            </Link>

            <Button
              type="submit"
              size="sm"
              disabled={saving}
              className="h-9 gap-2 bg-[#35343D] px-4 text-[12px] font-medium text-white hover:bg-[#24242B]"
            >
              {saving ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}

              {saving ? "Saving..." : "Save changes"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

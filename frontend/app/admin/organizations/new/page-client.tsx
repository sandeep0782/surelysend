"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Building2, Loader2, Save } from "lucide-react";

import { organizationApi } from "@/lib/organization-api";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

type OrganizationForm = {
  name: string;
  slug: string;
  email: string;
  phone: string;
  website: string;
  address: string;
};

const initialForm: OrganizationForm = {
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

export default function NewOrganizationPage() {
  const router = useRouter();

  const [form, setForm] = useState<OrganizationForm>(initialForm);

  const [slugEdited, setSlugEdited] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function update<K extends keyof OrganizationForm>(
    field: K,
    value: OrganizationForm[K],
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function handleNameChange(value: string) {
    setForm((previous) => ({
      ...previous,
      name: value,
      slug: slugEdited ? previous.slug : makeSlug(value),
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
      await organizationApi.create({
        name: form.name.trim(),
        slug: form.slug.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        website: form.website.trim(),
        address: form.address.trim(),
      });

      router.push("/admin/organizations");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to create organization.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="w-full min-w-0 space-y-6">
      {/* Page heading */}
      <div>
        <Link
          href="/admin/organizations"
          className="mb-5 inline-flex items-center gap-2 text-[12px] font-medium text-[#858590] transition-colors hover:text-[#303039]"
        >
          <ArrowLeft className="size-4" />
          Back to organizations
        </Link>

        <h1 className="text-[22px] font-semibold tracking-tight text-[#25252B]">
          New organization
        </h1>

        <p className="mt-1 text-[13px] text-[#858590]">
          Create a workspace for a new customer or business.
        </p>
      </div>

      {/* Organization form */}
      <form onSubmit={handleSubmit} className="w-full">
        <div className="w-full overflow-hidden rounded-lg border border-[#EAEAEE] bg-white">
          {/* Section heading */}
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
                value={form.name}
                onChange={(event) => handleNameChange(event.target.value)}
                placeholder="e.g. Acme Commerce"
                className="h-9"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="slug">
                Workspace slug <span className="text-red-500">*</span>
              </Label>

              <Input
                id="slug"
                value={form.slug}
                onChange={(event) => {
                  setSlugEdited(true);
                  update("slug", makeSlug(event.target.value));
                }}
                placeholder="acme-commerce"
                className="h-9"
                required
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
                value={form.email}
                onChange={(event) => update("email", event.target.value)}
                placeholder="admin@company.com"
                className="h-9"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Phone number</Label>

              <Input
                id="phone"
                type="tel"
                value={form.phone}
                onChange={(event) => update("phone", event.target.value)}
                placeholder="+91 9876543210"
                className="h-9"
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="website">Website</Label>

              <Input
                id="website"
                type="url"
                value={form.website}
                onChange={(event) => update("website", event.target.value)}
                placeholder="https://company.com"
                className="h-9"
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="address">Business address</Label>

              <Textarea
                id="address"
                value={form.address}
                onChange={(event) => update("address", event.target.value)}
                placeholder="Enter business address"
                rows={3}
                className="resize-y"
              />
            </div>
          </div>

          <Separator />

          {/* Validation error */}
          {error && (
            <div
              role="alert"
              className="mx-5 mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-[12px] text-red-700 md:mx-6"
            >
              {error}
            </div>
          )}

          {/* Form actions */}
          <div className="flex flex-wrap items-center justify-end gap-3 bg-[#FCFCFD] px-5 py-4 md:px-6">
            <Link
              href="/admin/organizations"
              className={cn(
                buttonVariants({
                  variant: "outline",
                  size: "sm",
                }),
                "h-9 px-4 text-[12px]",
              )}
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

              {saving ? "Creating..." : "Create organization"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

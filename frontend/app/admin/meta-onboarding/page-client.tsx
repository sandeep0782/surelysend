"use client";

import { useEffect, useState } from "react";
import { saveMetaPortfolio } from "@/lib/meta-business-portfolio-api";
import { fetchMetaBusinessDetails } from "@/lib/meta-business-discovery-api";
import { organizationApi, type Organization } from "@/lib/organization-api";
import { whatsAppAccountApi, type WhatsAppAccount } from "@/lib/whatsapp-account-api";

export default function MetaOnboardingPage({
  fixedOrganizationId,
}: {
  fixedOrganizationId?: string;
} = {}) {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState(fixedOrganizationId || "");
  const [portfolioId, setPortfolioId] = useState("1794162795121616");
  const [organizationsLoading, setOrganizationsLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [saving, setSaving] = useState(false);
  const loading = fetching || saving;
  const [result, setResult] = useState<any>(null);
  const [saved, setSaved] = useState(false);
  const [existingAccounts, setExistingAccounts] = useState<WhatsAppAccount[]>([]);
  const [selectedWabaId, setSelectedWabaId] = useState("");
  const [selectedPhoneId, setSelectedPhoneId] = useState("");

  const selectedWaba = result?.whatsappAccounts?.find(
    (w: any) => w.wabaId === selectedWabaId
  );

  const existingAccount = existingAccounts.find(
    (account) => account.phoneNumberId === selectedPhoneId
  );

  const selectedPhone = selectedWaba?.phoneNumbers?.find(
    (p: any) => p.phoneNumberId === selectedPhoneId
  );
  const [error, setError] = useState("");

  const resetFetchedData = () => {
    setResult(null);
    setSaved(false);
    setSelectedWabaId("");
    setSelectedPhoneId("");
  };

  useEffect(() => {
    organizationApi.list()
      .then((items) => {
        setOrganizations(items);
        if (!fixedOrganizationId) {
          setOrganizationId(
            items.find((item) => item.name.toLowerCase() === "mysmme")?._id
            || items[0]?._id
            || ""
          );
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Unable to load organizations"))
      .finally(() => setOrganizationsLoading(false));
  }, []);

  const handleFetch = async () => {
    if (!organizationId || !portfolioId.trim()) {
      setError("Select an organization and enter a Portfolio ID.");
      return;
    }
    setFetching(true);
    setError("");
    setResult(null);
    setSaved(false);
    setSelectedWabaId("");
    setSelectedPhoneId("");

    try {
      const data = await fetchMetaBusinessDetails(
        "",
        portfolioId.trim(),
      );
      const accounts = await whatsAppAccountApi.list();
      setExistingAccounts(accounts.accounts);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setFetching(false);
    }
  };

  const handleSave = async () => {
    if (!result || loading || saved) return;

    setSaving(true);
    setError("");

    try {
      await saveMetaPortfolio(
        organizationId,
        portfolioId.trim(),
        selectedPhoneId,
      );
      const accounts = await whatsAppAccountApi.list();
      setExistingAccounts(accounts.accounts);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    const initializeFacebook = () => {
      (window as any).FB?.init({
        appId: "1064263583103853",
        cookie: true,
        xfbml: false,
        version: "v23.0",
      });
    };

    (window as any).fbAsyncInit = initializeFacebook;

    if ((window as any).FB) {
      initializeFacebook();
      return;
    }

    const script = document.createElement("script");
    script.src = "https://connect.facebook.net/en_US/sdk.js";
    script.async = true;
    script.defer = true;
    script.id = "facebook-jssdk";
    document.body.appendChild(script);
  }, []);

  const launchEmbeddedSignup = () => {
    const FB = (window as any).FB;

    if (!FB) {
      alert("Facebook SDK is not loaded.");
      return;
    }

    FB.login(
      (response: any) => {
        console.log("Meta Embedded Signup response:", response);
      },
      {
        config_id: "1739367437557183",
        response_type: "code",
        override_default_response_type: true,
        extras: {
          setup: {},
        },
      },
    );
  };
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Meta Embedded Signup</h1>
        <p className="mt-2 text-sm text-gray-500">
          Connect an organization's WhatsApp Business Account securely through
          Meta.
        </p>
      </div>

      <div className="rounded-lg border bg-white p-6">
        <h2 className="text-lg font-medium">Connect WhatsApp Business</h2>

        <p className="mt-2 text-sm text-gray-500">
          Authorize your Meta Business Portfolio to connect WhatsApp Business
          Accounts and phone numbers.
        </p>

        <button
          type="button"
          onClick={launchEmbeddedSignup}
          className="mt-5 rounded-md bg-blue-600 px-5 py-2.5 text-white disabled:opacity-50"
        >
          Connect with Facebook
        </button>
        <p className="mt-3 text-xs text-gray-400">
          Meta authorization will be enabled in the next step.
        </p>
      </div>

      <div className="rounded-lg border bg-white p-6">
        <h2 className="text-lg font-medium">
          Business Portfolio Details
        </h2>

        <div className="mt-4 space-y-4">
          <div>
            <label htmlFor="meta-organization" className="block text-sm font-medium">
              Organization
            </label>
            <select
              id="meta-organization"
              value={organizationId}
              onChange={(e) => {
                setOrganizationId(e.target.value);
                resetFetchedData();
              }}
              disabled={!!fixedOrganizationId || organizationsLoading || loading}
              className="mt-2 w-full rounded-md border px-3 py-2"
            >
              <option value="">Select organization</option>
              {organizations.map((org) => (
                <option key={org._id} value={org._id}>
                  {org.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="meta-portfolio-id" className="block text-sm font-medium">
              Business Portfolio ID
            </label>
            <input
              id="meta-portfolio-id"
              value={portfolioId}
              onChange={(e) => {
                setPortfolioId(e.target.value);
                resetFetchedData();
              }}
              disabled={loading}
              placeholder="Enter Meta Business Portfolio ID"
              className="mt-2 w-full rounded-md border px-3 py-2"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={handleFetch}
          disabled={loading || organizationsLoading || !organizationId || !portfolioId.trim()}
          className="mt-4 rounded-md bg-blue-600 px-5 py-2.5 text-white disabled:opacity-50"
        >
          {fetching ? "Fetching..." : "Fetch Details"}
        </button>

        {error && (
          <p className="mt-4 text-sm text-red-600">{error}</p>
        )}

        {result && (
          <div className="mt-5">
            <p className="font-medium text-green-600">
              {saved ? "Details saved successfully" : "Details fetched successfully — not saved yet"}
            </p>
            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-medium">Select WABA</label>
                <select
                  value={selectedWabaId}
                  onChange={(e) => {
                    setSelectedWabaId(e.target.value);
                    setSelectedPhoneId("");
                    setSaved(false);
                  }}
                  className="mt-2 w-full rounded-md border px-3 py-2"
                >
                  <option value="">Select WhatsApp Business Account</option>
                  {result.whatsappAccounts?.map((w: any) => (
                    <option key={w.wabaId} value={w.wabaId}>
                      {w.wabaName} ({w.wabaId})
                    </option>
                  ))}
                </select>
              </div>

              {selectedWaba && (
                <div>
                  <label className="block text-sm font-medium">
                    Select WhatsApp Number
                  </label>
                  <select
                    value={selectedPhoneId}
                    onChange={(e) => {
                      setSelectedPhoneId(e.target.value);
                      setSaved(false);
                    }}
                    className="mt-2 w-full rounded-md border px-3 py-2"
                  >
                    <option value="">Select phone number</option>
                    {selectedWaba.phoneNumbers?.map((p: any) => (
                      <option key={p.phoneNumberId} value={p.phoneNumberId}>
                        {p.displayPhoneNumber} — {p.verifiedName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

        {result && selectedWaba && selectedPhone && (
          <button
            type="button"
            onClick={handleSave}
            disabled={loading || saved || !selectedWabaId || !selectedPhoneId}
            className="ml-3 mt-4 rounded-md bg-green-600 px-5 py-2.5 text-white disabled:opacity-50"
          >
            {saved ? "Saved" : saving ? "Saving..." : "Save Details"}
          </button>
        )}


              {selectedPhone && existingAccount && (
                <div className="rounded-md border p-4 text-sm">
                  <p className="font-medium">
                    Already Registered — {existingAccount.status}
                  </p>
                  <p>{existingAccount.name}</p>
                  <a
                    href={`/admin/accounts/${existingAccount._id}`}
                    className="text-blue-600 underline"
                  >
                    View Existing Account
                  </a>
                </div>
              )}

              {selectedPhone && (
                <div className="rounded-md border bg-gray-50 p-4 text-sm">
                  <p><strong>WABA:</strong> {selectedWaba.wabaName}</p>
                  <p><strong>Phone:</strong> {selectedPhone.displayPhoneNumber}</p>
                  <p><strong>Verified Name:</strong> {selectedPhone.verifiedName}</p>
                  <p><strong>Quality:</strong> {selectedPhone.qualityRating}</p>
                  <p><strong>Phone Number ID:</strong> {selectedPhone.phoneNumberId}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

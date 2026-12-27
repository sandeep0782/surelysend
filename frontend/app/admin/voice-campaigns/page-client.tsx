"use client";

import { useState } from "react";

import VoiceCampaignManager from "@/components/voice/voice-campaign-manager";
import VoiceCallHistory from "@/components/voice/voice-call-history";
import VoiceTelephoneHistory from "@/components/voice/voice-telephone-history";

type Tab = "campaigns" | "calls";

export default function AdminVoiceCampaignsPage() {
  const [activeTab, setActiveTab] = useState<Tab>("campaigns");
  const [headerActions, setHeaderActions] = useState<HTMLDivElement | null>(null);
  const [callMode, setCallMode] = useState<"live" | "simulated">("live");

  const tabs = [
    { id: "campaigns" as const, label: "Voice Campaigns" },
    { id: "calls" as const, label: "Call History" },
  ];

  return (
    <div className="w-full min-w-0 space-y-5 ss-admin-page">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">Voice Campaigns</h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage AI voice campaigns across all organizations.
          </p>
        </div>

        <div
          ref={setHeaderActions}
          className={activeTab === "campaigns" ? "flex flex-wrap items-center gap-2" : "hidden"}
        />
      </div>
      <div className="flex min-h-[46px] flex-wrap items-center gap-1 border-b border-gray-200">
        {tabs.map(tab => {
          const active = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={active}
              onClick={() => setActiveTab(tab.id)}
              className={
                "inline-flex items-center border-b-2 px-4 py-3 text-sm font-medium transition-colors " +
                (active
                  ? "border-[#00A878] text-[#00A878]"
                  : "border-transparent text-gray-500 hover:text-gray-900")
              }
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div hidden={activeTab !== "campaigns"}>
        <VoiceCampaignManager globalAdmin headerActions={headerActions} />
      </div>

      {activeTab === "calls" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-1 border-b border-gray-200">
            {(["live", "simulated"] as const).map(mode => (
              <button
                key={mode}
                type="button"
                aria-pressed={callMode === mode}
                onClick={() => setCallMode(mode)}
                className={
                  "border-b-2 px-4 py-3 text-sm font-medium transition-colors " +
                  (callMode === mode
                    ? "border-[#00A878] text-[#00A878]"
                    : "border-transparent text-gray-500 hover:text-gray-900")
                }
              >
                {mode === "live" ? "Live Calls" : "Simulated Calls"}
              </button>
            ))}
          </div>

          {callMode === "live"
            ? <VoiceTelephoneHistory globalAdmin embedded />
            : <VoiceCallHistory globalAdmin />
          }
        </div>
      )}
    </div>
  );
}

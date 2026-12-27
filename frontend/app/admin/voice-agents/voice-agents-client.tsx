"use client";

import { useState } from "react";

import VoiceAgentManager from "@/components/voice/voice-agent-manager";
import VoiceConversationHistory from "@/components/voice/voice-conversation-history";

type Tab = "agents" | "history";

export default function VoiceAgentsClient() {
  const [activeTab, setActiveTab] = useState<Tab>("agents");
  const [locked, setLocked] = useState(false);
  const [headerActions, setHeaderActions] = useState<HTMLDivElement | null>(null);
  const [historyVersion, setHistoryVersion] = useState(0);

  const tabs = [
    { id: "agents" as const, label: "Voice Agents" },
    { id: "history" as const, label: "Agent Test History" },
  ];

  return (
    <div className="w-full min-w-0 space-y-5 ss-admin-page">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">Voice Agents</h1>
          <p className="mt-1 text-sm text-gray-500">
            Configure AI voice assistants across all organizations.
          </p>
        </div>
        <div
          ref={setHeaderActions}
          hidden={activeTab !== "agents"}
          className="flex items-center gap-2"
        />
      </div>
      <div className="flex min-h-[46px] flex-wrap items-center gap-1 border-b border-gray-200">
        {tabs.map(tab => {
          const active = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              disabled={locked && tab.id !== "agents"}
              onClick={() => {
                if (tab.id === "history") {
                  setHistoryVersion(value => value + 1);
                }
                setActiveTab(tab.id);
              }}
              className={
                "inline-flex items-center border-b-2 px-4 py-3 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 " +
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

      <div hidden={activeTab !== "agents"}>
        <VoiceAgentManager
          globalAdmin
          onLockChange={setLocked}
          headerActions={headerActions}
        />
      </div>

      {activeTab === "history" && (
        <VoiceConversationHistory
          key={historyVersion}
          globalAdmin
        />
      )}


    </div>
  );
}

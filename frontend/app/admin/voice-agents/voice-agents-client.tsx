"use client";

import { useState } from "react";
import { Bot, History, PhoneCall } from "lucide-react";

import VoiceAgentManager from "@/components/voice/voice-agent-manager";
import VoiceConversationHistory from "@/components/voice/voice-conversation-history";
import VoiceCallHistory from "@/components/voice/voice-call-history";
import VoiceTelephoneHistory from "@/components/voice/voice-telephone-history";

type Tab = "agents" | "history" | "calls";

export default function VoiceAgentsClient() {
  const [activeTab, setActiveTab] = useState<Tab>("agents");
  const [callMode, setCallMode] = useState<"live" | "simulated">("live");
  const [locked, setLocked] = useState(false);
  const [historyVersion, setHistoryVersion] = useState(0);

  const tabs = [
    { id: "agents" as const, label: "Voice Agents", icon: Bot },
    { id: "history" as const, label: "Conversation History", icon: History },
    { id: "calls" as const, label: "Call History", icon: PhoneCall },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 border-b border-gray-200">
        {tabs.map(tab => {
          const Icon = tab.icon;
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
                "inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 " +
                (active
                  ? "border-[#00A878] text-[#00A878]"
                  : "border-transparent text-gray-500 hover:text-gray-900")
              }
            >
              <Icon size={18} />
              {tab.label}
            </button>
          );
        })}
      </div>

      <div hidden={activeTab !== "agents"}>
        <VoiceAgentManager
          globalAdmin
          onLockChange={setLocked}
        />
      </div>

      {activeTab === "history" && (
        <VoiceConversationHistory
          key={historyVersion}
          globalAdmin
        />
      )}

      {activeTab === "calls" && (
        <div className="space-y-5">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            {(["live", "simulated"] as const).map(mode => (
              <button
                key={mode}
                type="button"
                aria-pressed={callMode === mode}
                onClick={() => setCallMode(mode)}
                className={
                  "rounded-lg px-5 py-2.5 text-sm font-semibold transition " +
                  (callMode === mode
                    ? "bg-emerald-600 text-white"
                    : "text-slate-600 hover:bg-slate-50")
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

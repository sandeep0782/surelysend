import {
  plivoCallScope,
} from "./plivoCampaignAuthorization.js";

import type { Server } from "node:http";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { GoogleGenAI, Modality } from "@google/genai";
import WebSocket, { WebSocketServer } from "ws";

import VoiceCall from "../../models/VoiceCall.js";

import {
  recoverCommunicationPreferences,
} from "../communicationPreferenceRecoveryWorker.js";

import {
  enqueueCommunicationPreference,
} from "../communicationPreferenceQueueService.js";

import {
  detectCommunicationOptOut,
} from "../communicationOptOutDetectionService.js";
import VoiceConversation from "../../models/VoiceConversation.js";
import { processVoiceConversation } from "../voiceConversationProcessor.js";
import { VoiceAgent } from "../../models/VoiceAgent.js";

import {
  plivoToGeminiAudio,
  geminiToPlivoAudio,
} from "./plivoAudioService.js";

const languages: Record<string, string> = {
  "hi-en": "Natural Indian Hindi and Hinglish",
  hi: "Natural Indian Hindi",
  en: "Natural Indian English",
  gu: "Natural Gujarati",
};

export function plivoStreamingEnabled(): boolean {
  return (
    process.env.VOICE_TELEPHONY_ENABLED === "true" &&
    process.env.VOICE_TELEPHONY_LIVE_ENABLED === "true" &&
    process.env.PLIVO_LIVE_TEST_ENABLED === "true" &&
    process.env.PLIVO_AUDIO_STREAM_ENABLED === "true" &&
    process.env.GEMINI_LIVE_ENABLED === "true" &&
    Boolean(process.env.GEMINI_API_KEY)
  );
}

export function attachPlivoGeminiBridge(server: Server) {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 65536,
    perMessageDeflate: false,
  });

  server.on("upgrade", (req, socket, head) => {
    let url: URL;

    try {
      url = new URL(req.url || "/", "https://surelysend.com");
    } catch {
      socket.destroy();
      return;
    }

    if (url.pathname !== "/api/plivo/audio-stream") return;

    const callId = url.searchParams.get("callId") || "";
    const token = url.searchParams.get("token") || "";

    if (
      !plivoStreamingEnabled() ||
      !/^[a-f0-9]{24}$/i.test(callId) ||
      !/^[a-f0-9]{64}$/i.test(token)
    ) {
      socket.destroy();
      return;
    }

    const nonce = req.headers["x-plivo-signature-v3-nonce"];
    const signature = req.headers["x-plivo-signature-v3"];
    const authToken = process.env.PLIVO_AUTH_TOKEN?.trim();

    if (
      !authToken ||
      typeof nonce !== "string" ||
      typeof signature !== "string" ||
      nonce.length > 256 ||
      signature.length > 2048
    ) {
      socket.destroy();
      return;
    }

    const publicUrl =
      "wss://surelysend.com/api/plivo/audio-stream" +
      "?callId=" + callId + "&token=" + token;

    const expected = Buffer.from(
      createHmac("sha256", authToken)
        .update(publicUrl + "." + nonce)
        .digest("base64"),
      "utf8"
    );

    const verified = signature.split(",").some(value => {
      const received = Buffer.from(value.trim(), "utf8");
      return received.length === expected.length &&
        timingSafeEqual(received, expected);
    });

    if (!verified) {
      socket.destroy();
      return;
    }

    socket.on("error", () => socket.destroy());

    const tokenHash = createHash("sha256")
      .update(token)
      .digest("hex");

    void (async () => {
      const call = await VoiceCall.findOneAndUpdate(
        {
          _id: callId,
          telephonyProvider: "plivo",
          simulated: false,
          status: "in-progress",
          liveTestLock: "plivo-live-test",
          ...plivoCallScope(process.env.PLIVO_LIVE_CAMPAIGNS_ENABLED === "true"),
          streamTokenHash: tokenHash,
          streamTokenExpiresAt: { $gt: new Date() },
          streamConsumedAt: null,
        },
        {
          $set: {
            streamConsumedAt: new Date(),
            streamTokenHash: "",
          },
        },
        { returnDocument: "after" }
      );

      if (!call || socket.destroyed) {
        socket.destroy();
        return;
      }

      wss.handleUpgrade(req, socket, head, ws => {
        connectCall(ws, callId);
      });
    })().catch(() => socket.destroy());
  });

  function connectCall(ws: WebSocket, callId: string) {
    let closed = false;
    let started = false;
    let ready = false;
    let setupConfirmed = false;
    let notifySetup: (() => void) | undefined;

    const setupReady = new Promise<void>(resolve => {
      notifySetup = resolve;
    });
    let streamId = "";
    let firstAudioSent = false;

    console.log("[PLIVO STREAM] Secure WebSocket connected.");

    let session:
      Awaited<ReturnType<GoogleGenAI["live"]["connect"]>>
      | undefined;

    let conversationId = "";
    let organizationId = "";
    let customerPhoneNumber = "";
    let customerTurn = 0;
    let preferenceQueue: Promise<void> = Promise.resolve();
    let userText = "";
    let assistantText = "";

    const messages: {
      role: "user" | "assistant";
      text: string;
      timestamp: Date;
    }[] = [];

    function processCustomerPreference(reply: string) {
      if (!organizationId || !customerPhoneNumber || !reply.trim()) {
        return;
      }

      const decision = detectCommunicationOptOut(reply, "voice");

      if (decision.action === "none") return;

      const messageId = `voice:${callId}:${++customerTurn}`;

      preferenceQueue = preferenceQueue.then(async () => {
        try {
          const preference = {
            organizationId,
            channel: "voice" as const,
            address: customerPhoneNumber,
            messageId,
            reply,
          };

          const queued =
            await enqueueCommunicationPreference(preference);

          if (queued.queued && queued.jobId) {
            await recoverCommunicationPreferences(
              queued.jobId
            );
          }

          console.log("[VOICE PREFERENCE]", {
            callId,
            queued: queued.queued,
          });
        } catch {
          console.error("[VOICE PREFERENCE] Processing failed.", {
            callId,
            messageId,
          });
        }
      });
    }

    function flush(completedCustomerTurn = false) {
      if (completedCustomerTurn && userText.trim()) {
        processCustomerPreference(userText.trim());
      }
      if (userText.trim()) {
        messages.push({
          role: "user",
          text: userText.trim().slice(0, 10000),
          timestamp: new Date(),
        });
      }

      if (assistantText.trim()) {
        messages.push({
          role: "assistant",
          text: assistantText.trim().slice(0, 10000),
          timestamp: new Date(),
        });
      }

      userText = "";
      assistantText = "";
    }

    function send(data: object) {
      if (closed || ws.readyState !== WebSocket.OPEN) return;

      if (ws.bufferedAmount > 262144) {
        void cleanup();
        return;
      }

      ws.send(JSON.stringify(data));
    }

    const timeout = setTimeout(() => {
      void cleanup();
    }, 60000);

    const setupTimeout = setTimeout(() => {
      if (!ready) void cleanup();
    }, 15000);

    async function cleanup() {
      if (closed) return;
      closed = true;
      notifySetup?.();

      clearTimeout(timeout);
      clearTimeout(setupTimeout);

      flush();

      try {
        session?.close();
      } catch {}

      try {
        ws.close();
      } catch {}

      await preferenceQueue;

      if (conversationId) {
        try {
          await VoiceConversation.updateOne(
            {
              _id: conversationId,
              organization: organizationId,
              channel: "phone",
              direction: "outbound",
              phoneTranscriptFinalizedAt: null,
            },
            {
              $push: {
                messages: { $each: messages.slice(0, 200) },
              },
              $set: {
                phoneTranscriptFinalizedAt: new Date(),
              },
            },
            { runValidators: true }
          );

          console.log("[PLIVO STREAM] Telephone transcript finalized.");

          void processVoiceConversation(
            conversationId,
            organizationId
          ).catch(() => {
            console.error("[PLIVO STREAM] Analysis processing failed.");
          });
        } catch {
          console.error("[PLIVO STREAM] Transcript save failed.");
        }
      }
    }

    ws.on("close", code => {
      console.log("[PLIVO STREAM] Telephone stream closed:", code);
      void cleanup();
    });
    ws.on("error", () => void cleanup());

    ws.on("message", raw => {
      void (async () => {
        if (closed) return;

        if (!plivoStreamingEnabled()) {
          await cleanup();
          return;
        }

        const event = JSON.parse(raw.toString());

        if (event.event === "start") {
          if (started) return;
          started = true;

          console.log("[PLIVO STREAM] Start event received.");

          const call = await VoiceCall.findOne({
            _id: callId,
            status: "in-progress",
            telephonyProvider: "plivo",
            simulated: false,
            ...plivoCallScope(process.env.PLIVO_LIVE_CAMPAIGNS_ENABLED === "true"),
            liveTestLock: "plivo-live-test",
          });

          if (
            !call ||
            event.start?.callId !== call.providerCallId ||
            event.start?.mediaFormat?.encoding !== "audio/x-mulaw" ||
            Number(event.start?.mediaFormat?.sampleRate) !== 8000 ||
            typeof event.start?.streamId !== "string"
          ) {
            console.error("[PLIVO STREAM] Start validation failed.", {
              callFound: Boolean(call),
              callMatched: Boolean(call && event.start?.callId === call.providerCallId),
              accountMatched: event.start?.accountId === process.env.PLIVO_AUTH_ID,
              encodingMatched: event.start?.mediaFormat?.encoding === "audio/x-mulaw",
              sampleRateMatched: Number(event.start?.mediaFormat?.sampleRate) === 8000,
              streamIdPresent: typeof event.start?.streamId === "string",
            });
            await cleanup();
            return;
          }

          if (event.start?.accountId !== process.env.PLIVO_AUTH_ID) {
            console.warn(
              "[PLIVO STREAM] Account metadata differs; signed call identity verified."
            );
          }

          streamId = event.start.streamId;

          const agent = await VoiceAgent.findOne({
            _id: call.voiceAgent,
            organization: call.organization,
            isActive: true,
          });

          if (!agent || closed || !plivoStreamingEnabled()) {
            await cleanup();
            return;
          }

          conversationId = String(call.conversation || "");
          organizationId = String(call.organization);

          customerPhoneNumber = String(
            call.toNumber || ""
          ).replace(/^\+/, "");

          const ai = new GoogleGenAI({
            apiKey: process.env.GEMINI_API_KEY!,
            httpOptions: { apiVersion: "v1beta" },
          });

          const model =
            process.env.GEMINI_LIVE_MODEL ||
            "gemini-2.5-flash-native-audio-latest";

          const instructions = [
            "You are an AI telephone assistant for SurelySend.",
            "Clearly disclose that you are an AI assistant.",
            "This is an authorized telephone integration test.",
            "Tell the recipient the conversation is transcribed.",
            "Speak naturally with an Indian accent.",
            "Keep answers short and allow interruptions.",
            "Never request OTPs, passwords or payment credentials.",
            "Do not invent order information or claim real transactions.",
            "Respect requests to stop the conversation.",
            `Agent name: ${agent.name}`,
            `Language: ${languages[agent.language] || languages["hi-en"]}`,
            `Purpose: ${agent.purpose}`,
            `Opening message: ${agent.openingMessage}`,
            `Instructions: ${agent.instructions}`,
            "RESPONSE SPEED: Respond promptly once the customer finishes speaking.",
            "Keep replies natural, concise and generally within one or two short sentences.",
            "Avoid unnecessary filler words, repetition and lengthy explanations.",
            "Do not interrupt the customer or rush through important information.",

            "MANDATORY BRAND PRONUNCIATION:",
            "Pronounce MYSMME as one word: misme (मिस्मे).",
            "Never pronounce MYSMME letter by letter or as an acronym.",
            "When speaking Hindi or Hinglish, say मिस्मे naturally.",
            "Pronounce mysmme.com as misme dot com.",
            "Apply this pronunciation in greetings and throughout the entire conversation.",
            "Keep the official written brand name MYSMME unchanged.",

            "MANDATORY VOICE PERSONA: Use a feminine speaking persona consistent with the selected female voice.",
            "When speaking Hindi or Hinglish, always use feminine grammatical forms when referring to yourself.",
            "Use करती हूँ, करूँगी, बोल रही हूँ, बता सकती हूँ, समझ गई and मदद करूँगी.",
            "Never refer to yourself using करता हूँ, करूँगा, बोल रहा हूँ, बता सकता हूँ or समझ गया.",
            "Apply feminine grammar throughout greetings, explanations, confirmations and closing messages.",
            "Correct masculine self-reference in configured opening messages while preserving their meaning.",
            "Address customers respectfully as आप without assuming their gender.",
            "These voice persona rules apply throughout the entire conversation.",

          ].join("\n");

          console.log("[PLIVO STREAM] Connecting Gemini.");

          session = await ai.live.connect({
            model,
            config: {
              responseModalities: [Modality.AUDIO],
              ...(model.includes("gemini-2.5-flash-native-audio")
                ? { thinkingConfig: { thinkingBudget: 0 } }
                : {}),

              realtimeInputConfig: {
                automaticActivityDetection: {
                  disabled: false,
                  silenceDurationMs: 500,
                },
              },

              inputAudioTranscription: {},
              outputAudioTranscription: {},
              systemInstruction: instructions,
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName: process.env.GEMINI_LIVE_VOICE || "Kore",
                  },
                },
              },
            },
            callbacks: {
              onmessage: message => {
                if (closed) return;

                try {
                  if (message.setupComplete) {
                    setupConfirmed = true;
                    console.log("[PLIVO STREAM] Gemini setup confirmed.");
                    notifySetup?.();
                    return;
                  }

                  const content = message.serverContent;

                  if (!content) return;

                  if (content.interrupted) {
                    send({ event: "clearAudio", streamId });
                  }

                  userText = (
                    userText + (content.inputTranscription?.text || "")
                  ).slice(0, 10000);

                  assistantText = (
                    assistantText + (content.outputTranscription?.text || "")
                  ).slice(0, 10000);

                  if (!content.interrupted) {
                    for (const part of content.modelTurn?.parts || []) {
                      if (
                        part.inlineData?.data &&
                        part.inlineData.mimeType?.startsWith("audio/pcm")
                      ) {
                        if (!firstAudioSent) {
                          firstAudioSent = true;
                          console.log("[PLIVO STREAM] First AI audio received.");
                        }

                        send({
                          event: "playAudio",
                          media: {
                            contentType: "audio/x-mulaw",
                            sampleRate: 8000,
                            payload: geminiToPlivoAudio(
                              part.inlineData.data
                            ),
                          },
                        });
                      }
                    }
                  }

                  if (content.turnComplete) {
                    flush(true);
                  } else if (content.interrupted) {
                    flush(false);
                  }
                } catch {
                  void cleanup();
                }
              },
              onerror: () => {
                console.error("[PLIVO STREAM] Gemini WebSocket error.");
                void cleanup();
              },
              onclose: event => {
                if (!closed) {
                  console.error("[PLIVO STREAM] Gemini closed:", event.code);
                }
                void cleanup();
              },
            },
          });

          if (closed) {
            session.close();
            return;
          }

          await setupReady;

          if (closed || !setupConfirmed) {
            session.close();
            return;
          }

          ready = true;
          clearTimeout(setupTimeout);

          if (conversationId) {
            await VoiceConversation.updateOne(
              {
                _id: conversationId,
                organization: organizationId,
              },
              { $set: { model } }
            );
          }

          if (closed) return;

          session.sendRealtimeInput({
            text: "Start with your AI disclosure and opening greeting now.",
          });

          console.log("[PLIVO STREAM] Gemini connected.");
          return;
        }

        if (
          event.event === "media" &&
          ready &&
          session &&
          typeof event.media?.payload === "string" &&
          event.media.payload.length <= 22000
        ) {
          session.sendRealtimeInput({
            audio: {
              data: plivoToGeminiAudio(event.media.payload),
              mimeType: "audio/pcm;rate=16000",
            },
          });
        }

        if (event.event === "stop") {
          await cleanup();
        }
      })().catch(() => void cleanup());
    });
  }

  console.log("[PLIVO STREAM] WebSocket bridge registered.");
}

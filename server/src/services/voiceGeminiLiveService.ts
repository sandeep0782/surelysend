import { GoogleGenAI, Modality } from "@google/genai";

type GeminiLiveAgent = {
  name: string;
  language: string;
  purpose: string;
  openingMessage: string;
  instructions: string;
};

const languages: Record<string, string> = {
  "hi-en": "Natural Indian Hindi and Hinglish",
  hi: "Natural Indian Hindi",
  en: "Natural Indian English",
  gu: "Natural Gujarati",
};

export async function createGeminiLiveSession(
  agent: GeminiLiveAgent,
) {
  if (process.env.GEMINI_LIVE_ENABLED !== "true") {
    throw new Error("Gemini Live is disabled.");
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("Gemini API key is missing.");
  }

  const model =
    process.env.GEMINI_LIVE_MODEL ||
    "gemini-2.5-flash-native-audio-latest";

  const voice = process.env.GEMINI_LIVE_VOICE || "Kore";

  const configuredDuration = Number(
    process.env.GEMINI_LIVE_MAX_SESSION_SECONDS || 180
  );

  const maxDurationSeconds =
    Number.isFinite(configuredDuration)
      ? Math.min(300, Math.max(30, Math.floor(configuredDuration)))
      : 180;

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { apiVersion: "v1alpha" },
  });

  const systemInstruction = [
    "You are an AI customer support voice assistant.",
    `Agent name: ${agent.name}`,
    `Purpose: ${agent.purpose}`,
    `Language: ${languages[agent.language] || languages["hi-en"]}`,
    `Opening message: ${agent.openingMessage}`,
    `Agent instructions: ${agent.instructions}`,
    "Speak naturally with an Indian accent.",
    "Use short, conversational sentences.",
    "Ask one question at a time.",
    "Allow the customer to interrupt.",
    "Do not invent customer or order information.",
    "Do not claim to perform real transactions.",
    "Never request passwords, OTPs or payment credentials.",
    "This is a browser test conversation.",
    "Clearly identify yourself as an AI assistant.",
    "End the conversation politely.",
  ].join("\n");

  const expiresAt = new Date(
    Date.now() + (maxDurationSeconds + 60) * 1000
  );

  const token = await ai.authTokens.create({
    config: {
      uses: 1,
      expireTime: expiresAt.toISOString(),
      newSessionExpireTime: new Date(
        Date.now() + 60000
      ).toISOString(),
      liveConnectConstraints: {
        model,
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction,
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: voice,
              },
            },
          },
        },
      },
    },
  });

  if (!token.name) {
    throw new Error("Unable to create Gemini Live token.");
  }

  return {
    token: token.name,
    model,
    voice,
    apiVersion: "v1alpha",
    expiresAt: expiresAt.toISOString(),
    maxDurationSeconds,
  };
}

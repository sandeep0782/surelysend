import OpenAI from "openai";
import { createHash } from "node:crypto";

interface AgentConfig {
  name: string;
  language: string;
  instructions: string;
  openingMessage: string;
}

export async function createVoiceTestSession(
  agent: AgentConfig,
  userId: string,
) {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured.");
  }

  const client = new OpenAI({
    apiKey,
    timeout: 20000,
    maxRetries: 0,
  });

  const model =
    process.env.OPENAI_REALTIME_MODEL ||
    "gpt-realtime-2.1-mini";

  const voice = "marin";

  const languages: Record<string, string> = {
    "hi-en": "Hindi and English",
    hi: "Hindi",
    en: "English",
    gu: "Gujarati",
  };

  const instructions = [
    `You are ${agent.name}, an AI voice assistant.`,
    `Preferred language: ${languages[agent.language] || "English"}.`,
    "This is a simulated browser test.",
    "Clearly identify yourself as an AI assistant.",
    "Never request passwords, OTPs or payment credentials.",
    "Do not claim to have completed real orders or transactions.",
    `Agent instructions: ${agent.instructions}`,
    `Opening message: ${agent.openingMessage}`,
  ].join("\n");

  const secret = await client.realtime.clientSecrets.create(
    {
      expires_after: {
        anchor: "created_at",
        seconds: 60,
      },
      session: {
        type: "realtime",
        model,
        instructions,
        output_modalities: ["audio"],
        audio: {
          input: {
            transcription: {
              model: "gpt-4o-mini-transcribe",
            },
            turn_detection: {
              type: "server_vad",
            },
          },
          output: {
            voice,
          },
        },
      },
    },
    {
      headers: {
        "OpenAI-Safety-Identifier": createHash("sha256")
          .update(userId)
          .digest("hex"),
      },
    },
  );

  return {
    clientSecret: secret.value,
    expiresAt: secret.expires_at,
    model,
    voice,
  };
}

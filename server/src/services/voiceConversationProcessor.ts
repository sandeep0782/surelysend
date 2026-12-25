import VoiceConversation from "../models/VoiceConversation.js";
import { VoiceAgent } from "../models/VoiceAgent.js";
import {
  analyzeVoiceConversation,
} from "./voiceConversationAnalysisService.js";

export async function processVoiceConversation(
  conversationId: string,
  organizationId: string,
) {
  const filter = {
    _id: conversationId,
    organization: organizationId,
    provider: "gemini",
    status: "completed",
    $or: [
      {
        direction: "test",
        channel: "browser",
      },
      {
        direction: "outbound",
        channel: "phone",
        phoneTranscriptFinalizedAt: { $type: "date" },
      },
    ],
  };

  const startedAt = new Date();

  const conversation = await VoiceConversation.findOneAndUpdate(
    {
      ...filter,
      $and: [
        {
          $or: [
            { analysisStatus: { $exists: false } },
            { analysisStatus: "pending" },
            { analysisStatus: "failed" },
            {
              channel: "phone",
              direction: "outbound",
              analysisStatus: "skipped",
              analysisAttempts: 0,
            },
          ],
        },
        {
          $or: [
            { analysisAttempts: { $exists: false } },
            { analysisAttempts: { $lt: 3 } },
          ],
        },
      ],
    },
    {
      $set: {
        analysisStatus: "processing",
        analysisStartedAt: startedAt,
        analysisError: "",
      },
      $inc: {
        analysisAttempts: 1,
      },
    },
    { returnDocument: "after" },
  );

  if (!conversation) return;

  const processingFilter = {
    ...filter,
    analysisStatus: "processing",
    analysisStartedAt: startedAt,
  };

  try {
    if (!conversation.messages.some(
      (message: { role: string }) => message.role === "user"
    )) {
      await VoiceConversation.updateOne(
        processingFilter,
        {
          $set: {
            analysisStatus: "skipped",
            summary: "No customer response was recorded.",
            analyzedAt: new Date(),
          },
        },
      );
      return;
    }

    const agent = await VoiceAgent.findOne({
      _id: conversation.voiceAgent,
      organization: organizationId,
    }).lean();

    const analysis = await analyzeVoiceConversation({
      purpose: agent?.purpose || "custom",
      language: conversation.language,
      messages: conversation.messages.map(
        (message: { role: string; text: string }) => ({
          role: message.role,
          text: message.text,
        })
      ),
    });

    await VoiceConversation.updateOne(
      processingFilter,
      {
        $set: {
          ...analysis,
          analysisStatus: "completed",
          analysisProvider: "gemini",
          analysisModel:
            process.env.GEMINI_ANALYSIS_MODEL ||
            process.env.GEMINI_VOICE_MODEL ||
            "gemini-3.5-flash-lite",
          analyzedAt: new Date(),
          analysisError: "",
        },
      },
      { runValidators: true },
    );

    console.log("Voice conversation analysis completed", {
      conversationId,
    });

  } catch {
    await VoiceConversation.updateOne(
      processingFilter,
      {
        $set: {
          analysisStatus: "failed",
          analysisError: "Unable to analyze conversation. Retry required.",
        },
      },
    );

    console.error("Voice conversation analysis failed", {
      conversationId,
    });
  }
}

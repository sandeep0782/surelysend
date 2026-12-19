import { Types } from "mongoose";
import {
  getEffectiveQrCampaignSettings,
} from "./qrCampaignRuntimeSettings.js";
import QrCampaignDailyQuota from "../models/QrCampaignDailyQuota";
import {
  QR_CAMPAIGN_CONFIG,
  getQrCampaignDayKey,
  getNextQrCampaignDay,
} from "./qrCampaignConfig";

export interface QrQuotaReservation {
  allowed: boolean;
  dayKey: string;
  reservedCount: number;
  nextAvailableAt: Date | null;
}

export async function reserveQrCampaignDailyQuota(
  organization: Types.ObjectId,
  qrConnection: Types.ObjectId,
  now = new Date(),
): Promise<QrQuotaReservation> {
  const dayKey = getQrCampaignDayKey(now);
  const effectiveSettings =
    await getEffectiveQrCampaignSettings();

  // Atomic upsert creates the shared quota document if necessary.
  // The unique index ensures one quota per QR connection per day.
  try {
    await QrCampaignDailyQuota.updateOne(
      { qrConnection, dayKey },
      {
        $setOnInsert: {
          organization,
          qrConnection,
          dayKey,
          reservedCount: 0,
        },
      },
      { upsert: true },
    );
  } catch (error) {
    // Concurrent initialization may encounter the unique index.
    // Only ignore a duplicate-key error; propagate other failures.
    if (
      !error ||
      typeof error !== "object" ||
      !("code" in error) ||
      error.code !== 11000
    ) {
      throw error;
    }
  }

  const quota = await QrCampaignDailyQuota.findOneAndUpdate(
    {
      qrConnection,
      dayKey,
      reservedCount: {
        $lt: effectiveSettings.maxRecipientsPerDay,
      },
      $or: [
        { lastReservedAt: null },
        { lastReservedAt: { $exists: false } },
        {
          lastReservedAt: {
            $lte: new Date(
              now.getTime() - effectiveSettings.sendIntervalMs,
            ),
          },
        },
      ],
    },
    {
      $inc: { reservedCount: 1 },
      $set: { lastReservedAt: now },
    },
    { returnDocument: "after" },
  );

  if (!quota) {
    const current = await QrCampaignDailyQuota.findOne({
      qrConnection,
      dayKey,
    }).lean();

    const dailyLimitReached =
      (current?.reservedCount ?? 0) >=
      effectiveSettings.maxRecipientsPerDay;

    const cooldownEnd = current?.lastReservedAt
      ? new Date(
          current.lastReservedAt.getTime() +
            effectiveSettings.sendIntervalMs,
        )
      : new Date(now.getTime() + effectiveSettings.sendIntervalMs);

    return {
      allowed: false,
      dayKey,
      reservedCount: current?.reservedCount ?? 0,
      nextAvailableAt: dailyLimitReached
        ? getNextQrCampaignDay(now)
        : cooldownEnd > now
          ? cooldownEnd
          : new Date(now.getTime() + QR_CAMPAIGN_CONFIG.pollIntervalMs),
    };
  }

  return {
    allowed: true,
    dayKey,
    reservedCount: quota.reservedCount,
    nextAvailableAt: null,
  };
}

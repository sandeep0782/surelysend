import { Types } from "mongoose";
import OrganizationQrDailyQuota from "../models/OrganizationQrDailyQuota";
import { getRequiredOrganizationQrSettings } from "./organizationQrSettingsService";
import {
  getQrCampaignDayKey,
  getNextQrCampaignDay,
  QR_CAMPAIGN_CONFIG,
} from "./qrCampaignConfig";

export interface OrganizationQrQuotaReservation {
  allowed: boolean;
  dayKey: string;
  reservedCount: number;
  nextAvailableAt: Date | null;
}

/**
 * Atomically reserves one organization-wide QR sending slot.
 *
 * All QR connections belonging to the organization share
 * the same daily counter and cooldown.
 *
 * Reservations are deliberately conservative: a reserved
 * slot is not refunded automatically after an uncertain send.
 */
export async function reserveOrganizationQrDailyQuota(
  organization: Types.ObjectId,
  now = new Date(),
): Promise<OrganizationQrQuotaReservation> {
  const settings = await getRequiredOrganizationQrSettings(
    String(organization)
  );

  const dayKey = getQrCampaignDayKey(now);

  try {
    await OrganizationQrDailyQuota.updateOne(
      { organization, dayKey },
      {
        $setOnInsert: {
          organization,
          dayKey,
          reservedCount: 0,
        },
      },
      { upsert: true },
    );
  } catch (error) {
    if (
      !error ||
      typeof error !== "object" ||
      !("code" in error) ||
      error.code !== 11000
    ) {
      throw error;
    }
  }

  const quota = await OrganizationQrDailyQuota.findOneAndUpdate(
    {
      organization,
      dayKey,
      reservedCount: { $lt: settings.maxRecipientsPerDay },
      $or: [
        { lastReservedAt: null },
        { lastReservedAt: { $exists: false } },
        {
          lastReservedAt: {
            $lte: new Date(
              now.getTime() - settings.sendIntervalMs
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
    const current = await OrganizationQrDailyQuota.findOne({
      organization,
      dayKey,
    }).lean();

    const dailyLimitReached =
      (current?.reservedCount ?? 0) >=
      settings.maxRecipientsPerDay;

    const cooldownEnd = current?.lastReservedAt
      ? new Date(
          current.lastReservedAt.getTime() +
            settings.sendIntervalMs
        )
      : new Date(now.getTime() + settings.sendIntervalMs);

    return {
      allowed: false,
      dayKey,
      reservedCount: current?.reservedCount ?? 0,
      nextAvailableAt: dailyLimitReached
        ? getNextQrCampaignDay(now)
        : cooldownEnd > now
          ? cooldownEnd
          : new Date(
              now.getTime() + QR_CAMPAIGN_CONFIG.pollIntervalMs
            ),
    };
  }

  return {
    allowed: true,
    dayKey,
    reservedCount: quota.reservedCount,
    nextAvailableAt: null,
  };
}

import mongoose, { Types, type ClientSession } from "mongoose";
import QrCampaignDailyQuota from "../models/QrCampaignDailyQuota";
import OrganizationQrDailyQuota from "../models/OrganizationQrDailyQuota";
import { getRequiredOrganizationQrSettings } from "./organizationQrSettingsService";
import {
  getQrCampaignDayKey,
  getNextQrCampaignDay,
  QR_CAMPAIGN_CONFIG,
} from "./qrCampaignConfig";
import type { QrQuotaReservation } from "./qrCampaignQuotaService";

class QuotaUnavailable extends Error {
  constructor(public readonly nextAvailableAt: Date) {
    super("QR_QUOTA_UNAVAILABLE");
  }
}

function nextAvailability(
  reservedCount: number,
  lastReservedAt: Date | null | undefined,
  limit: number,
  intervalMs: number,
  now: Date,
): Date {
  if (reservedCount >= limit) return getNextQrCampaignDay(now);
  const cooldown = lastReservedAt
    ? new Date(lastReservedAt.getTime() + intervalMs)
    : new Date(now.getTime() + QR_CAMPAIGN_CONFIG.pollIntervalMs);
  return cooldown > now
    ? cooldown
    : new Date(now.getTime() + QR_CAMPAIGN_CONFIG.pollIntervalMs);
}

/**
 * Reserves one organization and one QR-connection slot together.
 * A failed reservation rolls back both counters.
 */
export async function reserveCombinedQrCampaignQuota(
  organization: Types.ObjectId,
  qrConnection: Types.ObjectId,
  now = new Date(),
): Promise<QrQuotaReservation> {
  const settings = await getRequiredOrganizationQrSettings(
    String(organization)
  );
  const dayKey = getQrCampaignDayKey(now);

  let reservedCount = 0;

  try {
    // Retry only concurrency conflicts. Never retry an
    // application-level quota denial.
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await mongoose.connection.transaction(async (session: ClientSession) => {
      const org = await OrganizationQrDailyQuota.findOne({
        organization,
        dayKey,
      }).session(session);

      const connection = await QrCampaignDailyQuota.findOne({
        organization,
        qrConnection,
        dayKey,
      }).session(session);

      const orgCount = org?.reservedCount ?? 0;
      const connectionCount = connection?.reservedCount ?? 0;

      const orgNext = nextAvailability(
        orgCount,
        org?.lastReservedAt,
        settings.maxRecipientsPerDay,
        settings.sendIntervalMs,
        now,
      );

      const connectionNext = nextAvailability(
        connectionCount,
        connection?.lastReservedAt,
        settings.maxRecipientsPerDay,
        settings.sendIntervalMs,
        now,
      );

      const orgBlocked =
        orgCount >= settings.maxRecipientsPerDay ||
        Boolean(org?.lastReservedAt &&
          org.lastReservedAt.getTime() + settings.sendIntervalMs >
            now.getTime());

      const connectionBlocked =
        connectionCount >= settings.maxRecipientsPerDay ||
        Boolean(connection?.lastReservedAt &&
          connection.lastReservedAt.getTime() + settings.sendIntervalMs >
            now.getTime());

      if (orgBlocked || connectionBlocked) {
        throw new QuotaUnavailable(
          new Date(
            Math.max(
              orgBlocked ? orgNext.getTime() : now.getTime(),
              connectionBlocked ? connectionNext.getTime() : now.getTime(),
            ),
          ),
        );
      }

      const orgUpdate = await OrganizationQrDailyQuota.updateOne(
        { organization, dayKey },
        {
          $inc: { reservedCount: 1 },
          $set: { lastReservedAt: now },
          $setOnInsert: { organization, dayKey },
        },
        { upsert: true, session },
      );

      const connectionUpdate = await QrCampaignDailyQuota.updateOne(
        { organization, qrConnection, dayKey },
        {
          $inc: { reservedCount: 1 },
          $set: { lastReservedAt: now },
          $setOnInsert: { organization, qrConnection, dayKey },
        },
        { upsert: true, session },
      );

      if (
        !orgUpdate.acknowledged ||
        !connectionUpdate.acknowledged
      ) {
        throw new Error("QR_QUOTA_RESERVATION_FAILED");
      }

      reservedCount = orgCount + 1;
        });
        break;
      } catch (error) {
        if (error instanceof QuotaUnavailable) throw error;

        const mongoError = error as {
          code?: number;
          hasErrorLabel?: (label: string) => boolean;
        };

        const retryable =
          mongoError.code === 11000 ||
          mongoError.code === 112 ||
          mongoError.hasErrorLabel?.("TransientTransactionError") === true;

        if (!retryable || attempt === 2) throw error;
      }
    }

    return {
      allowed: true,
      dayKey,
      reservedCount,
      nextAvailableAt: null,
    };
  } catch (error) {
    if (error instanceof QuotaUnavailable) {
      return {
        allowed: false,
        dayKey,
        reservedCount: 0,
        nextAvailableAt: error.nextAvailableAt,
      };
    }
    throw error;
  }
}

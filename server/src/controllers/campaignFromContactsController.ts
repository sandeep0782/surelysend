import type { Request, Response } from "express";
import mongoose, { Types } from "mongoose";
import { z } from "zod";
import {
  resolveContactGroupCandidates,
  ContactGroupError,
} from "../services/contactGroupService.js";

import Campaign, { type CampaignStatus } from "../models/Campaign";
import CampaignRun from "../models/CampaignRun";
import CampaignRecipient from "../models/CampaignRecipient";
import Contact from "../models/Contact";
import WhatsAppSuppression from "../models/WhatsAppSuppression";

export async function addCampaignFromContacts(req: Request, res: Response) {
  try {
    const campaignId = String(req.params.id);

    if (!Types.ObjectId.isValid(campaignId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid campaign ID",
      });
    }

    const campaign = await Campaign.findOne({
      _id: campaignId,
      status: { $in: ["draft", "completed", "failed"] },
    });

    if (!campaign) {
      return res.status(404).json({
        success: false,
        message: "Eligible campaign not found",
      });
    }

    const activeRun = await CampaignRun.exists({
      campaign: campaign._id,
      organization: campaign.organization,
      status: { $in: ["queued", "running"] },
    });

    if (activeRun) {
      return res.status(409).json({
        success: false,
        message: "Campaign run is active",
      });
    }

    const contactIds = req.body?.contactIds;

    if (
      !Array.isArray(contactIds) ||
      contactIds.length === 0 ||
      contactIds.length > 1000 ||
      contactIds.some(
        (id: unknown) =>
          typeof id !== "string" || !Types.ObjectId.isValid(id)
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Select 1 to 1000 valid Master Contacts",
      });
    }

    const contacts = await Contact.find({
      _id: { $in: contactIds },
      organization: campaign.organization,
      isActive: true,
      optedIn: true,
      // SUBSCRIPTION ELIGIBILITY FILTER
      subscriptionEnabled: { $ne: false },
      optedOutAt: null,
      $or: [
          {
            optedInAt: { $type: "date", $lte: new Date() },
          },
          {
            optInSource: "admin_verified_existing_consent",
            consentApprovedAt: { $type: "date", $lte: new Date() },
            consentStatus: "opted_in",
          },
        ],
        consentStatus: { $ne: "opted_out" },
      optInSource: { $exists: true, $nin: ["", null] },
    }).lean();

    const suppressed = await WhatsAppSuppression.find({
      organization: campaign.organization,
      phoneNumber: { $in: contacts.map((c) => c.phoneNumber) },
    }).select("phoneNumber").lean();

    const blocked = new Set(suppressed.map((s) => s.phoneNumber));

    const eligible = contacts.filter(
      (contact) => !blocked.has(contact.phoneNumber),
    );

    if (eligible.length === 0) {
      return res.status(200).json({
        success: true,
        message: "No eligible Master Contacts found",
        eligible: 0,
        inserted: 0,
      });
    }

    const operations = eligible.map((contact) => ({
      updateOne: {
        filter: {
          campaign: campaign._id,
          phoneNumber: contact.phoneNumber,
        },
        update: {
          $setOnInsert: {
            organization: campaign.organization,
            campaign: campaign._id,
            phoneNumber: contact.phoneNumber,
            name: contact.name,
            optedIn: true,
            optInSource: contact.optInSource,
            optedInAt: contact.optedInAt,
            consentApprovedAt: contact.consentApprovedAt,
            status: "pending",
          },
        },
        upsert: true,
      },
    }));

    const result = await CampaignRecipient.bulkWrite(operations, {
      ordered: false,
    });

    const totalRecipients = await CampaignRecipient.countDocuments({
      campaign: campaign._id,
      organization: campaign.organization,
    });

    await Campaign.updateOne(
      { _id: campaign._id, organization: campaign.organization },
      { $set: { totalRecipients } },
    );

    return res.status(200).json({
      success: true,
      message: "Master Contacts added to campaign",
      eligible: eligible.length,
      inserted: result.upsertedCount,
      duplicates: eligible.length - result.upsertedCount,
      totalRecipients,
    });
  } catch (error) {
    console.error("[CAMPAIGN FROM CONTACTS ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to add Master Contacts",
    });
  }
}


export async function addCampaignAudienceSelection(
  req: Request,
  res: Response
) {
  try {
    const actor = req.authUser;
    const superAdmin = actor?.role === "super-admin";
    if (!actor || (!superAdmin && (!actor.organizationId ||
      !["organization-admin", "campaign-manager"].includes(actor.role)))) {
      return res.status(403).json({
        success: false,
        message: "Campaign management permission required.",
      });
    }

    if (
      !req.is("application/json") ||
      req.get("Sec-Fetch-Site") === "cross-site"
    ) {
      return res.status(400).json({
        success: false,
        message: "A same-origin JSON request is required.",
      });
    }

    const id = String(req.params.id);

    const parsed = z.object({
      selection: z.enum(["all", "groups"]),
      groupIds: z.array(
        z.string().regex(/^[a-f0-9]{24}$/i)
      ).max(100).optional(),
    }).strict().safeParse(req.body);

    if (
      !/^[a-f0-9]{24}$/i.test(id) ||
      !parsed.success ||
      (
        parsed.data.selection === "groups" &&
        !parsed.data.groupIds?.length
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid campaign audience selection.",
      });
    }

    const allowedStatuses: CampaignStatus[] = superAdmin ? ["draft", "completed", "failed"] : ["draft"];
    const campaign = await Campaign.findOne({
      _id: id,
      status: { $in: allowedStatuses },
      ...(superAdmin ? {} : { organization: actor.organizationId }),
    }).select("organization").lean();

    if (!campaign) {
      return res.status(409).json({
        success: false,
        message: "Campaign unavailable for editing.",
      });
    }

    const organization = campaign.organization;

    let contactIds: Types.ObjectId[] | undefined;

    if (parsed.data.selection === "groups") {
      const candidates = await resolveContactGroupCandidates(
        String(organization),
        parsed.data.groupIds!
      );

      contactIds = [...new Set(
        candidates.customers
          .map(customer => customer.contactId)
          .filter(Boolean)
          .map(String)
      )].map(value => new Types.ObjectId(value));
    }

    const result = await mongoose.connection.transaction(
      async session => {
        const locked = await Campaign.findOneAndUpdate(
          {
            _id: id,
            organization,
            status: {
              $in: allowedStatuses,
            },
          },
          { $set: { updatedAt: new Date() } },
          { session, returnDocument: "after" }
        );

        if (!locked || await CampaignRun.exists({
          campaign: id,
          organization,
          status: { $in: ["queued", "running"] },
        }).session(session)) {
          return {
            error: "Campaign is unavailable or has an active run.",
            status: 409,
          };
        }

        const contacts = await Contact.aggregate([
          {
            $match: {
              organization,
              ...(contactIds
                ? { _id: { $in: contactIds } }
                : {}),

              isActive: true,
              optedIn: true,
              subscriptionEnabled: { $ne: false },
              optedOutAt: null,
              consentStatus: { $ne: "opted_out" },
              phoneNumber: /^[1-9]\d{7,14}$/,

              optInSource: {
                $exists: true,
                $nin: ["", null],
              },

              $or: [
                {
                  optedInAt: {
                    $type: "date",
                    $lte: new Date(),
                  },
                },
                {
                  optInSource: "admin_verified_existing_consent",
                  consentApprovedAt: {
                    $type: "date",
                    $lte: new Date(),
                  },
                  consentStatus: "opted_in",
                },
              ],
            },
          },
          {
            $lookup: {
              from: WhatsAppSuppression.collection.name,
              let: { phone: "$phoneNumber" },
              pipeline: [{
                $match: {
                  organization,
                  $expr: {
                    $eq: ["$phoneNumber", "$$phone"],
                  },
                },
              }],
              as: "suppression",
            },
          },
          {
            $match: {
              "suppression.0": { $exists: false },
            },
          },
          { $sort: { _id: 1 } },
          {
            $group: {
              _id: "$phoneNumber",
              name: { $first: "$name" },
              optInSource: { $first: "$optInSource" },
              optedInAt: { $first: "$optedInAt" },
              consentApprovedAt: {
                $first: "$consentApprovedAt",
              },
            },
          },
          { $limit: 10001 },
        ]).session(session);

        const filter = {
          organization,
          campaign: locked._id,
        };

        const current = await CampaignRecipient
          .countDocuments(filter)
          .session(session);

        const existing = await CampaignRecipient
          .countDocuments({
            ...filter,
            phoneNumber: {
              $in: contacts.map(item => item._id),
            },
          }).session(session);

        if (
          contacts.length > 10000 ||
          current + contacts.length - existing > 10000
        ) {
          return {
            error: "Maximum 10000 campaign recipients. Select smaller groups.",
            status: 400,
          };
        }

        let inserted = 0;

        if (contacts.length) {
          const result = await CampaignRecipient.bulkWrite(
            contacts.map(item => ({
              updateOne: {
                filter: {
                  ...filter,
                  phoneNumber: String(item._id),
                },
                update: {
                  $setOnInsert: {
                    ...filter,
                    phoneNumber: String(item._id),
                    name: item.name || "",
                    optedIn: true,
                    optInSource: item.optInSource,
                    optedInAt: item.optedInAt,
                    consentApprovedAt: item.consentApprovedAt,
                    status: "pending" as const,
                  },
                },
                upsert: true,
              },
            })),
            { session }
          );

          inserted = result.upsertedCount;
        }

        const totalRecipients = await CampaignRecipient
          .countDocuments(filter)
          .session(session);

        await Campaign.updateOne(
          { _id: locked._id, organization },
          { $set: { totalRecipients } },
          { session }
        );

        return {
          eligible: contacts.length,
          inserted,
          duplicates: contacts.length - inserted,
          totalRecipients,
        };
      }
    );

    if ("error" in result) {
      return res.status(result.status || 409).json({
        success: false,
        message: result.error,
      });
    }

    return res.json({
      success: true,
      ...result,
    });
  } catch (error) {
    if (error instanceof ContactGroupError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }

    console.error("Unable to add WhatsApp campaign audience.");

    return res.status(500).json({
      success: false,
      message: "Unable to add campaign recipients.",
    });
  }
}

import type { Request, Response } from "express";
import mongoose from "mongoose";
import Contact from "../models/Contact.js";
import WhatsAppSuppression from "../models/WhatsAppSuppression.js";
import { Organization } from "../models/Organization.js";
import { OrganizationQrSettings } from "../models/OrganizationQrSettings.js";
import { logActivity } from "../services/activityLogService.js";
import { qrConsentFilter } from "../services/qrAuthorizedTestService.js";

function resolveOrganization(req: Request): string | null {
  const auth = req.authUser;
  if (!auth) return null;

  if (auth.role === "super-admin") {
    const id = req.query.organization;
    return typeof id === "string" && mongoose.isValidObjectId(id)
      ? id
      : null;
  }

  if (auth.role !== "organization-admin") return null;

  return auth.organizationId &&
    mongoose.isValidObjectId(auth.organizationId)
    ? auth.organizationId
    : null;
}

function maskPhone(phone: string): string {
  return `••••••${phone.slice(-4)}`;
}

async function getContext(req: Request, res: Response) {
  const organizationId = resolveOrganization(req);

  if (!organizationId) {
    res.status(403).json({
      success: false,
      message: "Organization access required",
    });
    return null;
  }

  const organization = await Organization.findById(organizationId)
    .select("status");

  if (!organization || organization.status !== "active") {
    res.status(403).json({
      success: false,
      message: "Organization is not active",
    });
    return null;
  }

  return organizationId;
}

export async function getQrTestRecipient(req: Request, res: Response) {
  try {
    const organizationId = await getContext(req, res);
    if (!organizationId) return;

    const settings = await OrganizationQrSettings.findOne({
      organization: organizationId,
    }).select("authorizedTestContact");

    if (!settings?.authorizedTestContact) {
      return res.json({ success: true, recipient: null });
    }

    const contact = await Contact.findOne({
      _id: settings.authorizedTestContact,
      organization: organizationId,
    });

    if (!contact) {
      return res.json({ success: true, recipient: null });
    }

    const now = new Date();

    const suppressed = await WhatsAppSuppression.exists({
      organization: organizationId,
      phoneNumber: contact.phoneNumber,
    });

    const eligible =
      contact.isActive &&
      contact.optedIn &&
      contact.consentStatus !== "opted_out" &&
      !!contact.optInSource?.trim() &&
      (
        (!!contact.optedInAt && contact.optedInAt <= now) ||
        (
          contact.optInSource === "admin_verified_existing_consent" &&
          contact.consentStatus === "opted_in" &&
          !!contact.consentApprovedAt &&
          contact.consentApprovedAt <= now
        )
      ) &&
      !suppressed;

    return res.json({
      success: true,
      recipient: {
        contactId: String(contact._id),
        name: contact.name,
        maskedPhone: maskPhone(contact.phoneNumber),
        eligible,
      },
    });
  } catch (error) {
    console.error("[QR TEST RECIPIENT GET]", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load test recipient",
    });
  }
}

export async function updateQrTestRecipient(req: Request, res: Response) {
  try {
    const organizationId = await getContext(req, res);
    if (!organizationId) return;

    const body = req.body;

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      Object.keys(body).length !== 1 ||
      !mongoose.isValidObjectId(body.contactId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid contactId required",
      });
    }

    const contact = await Contact.findOne({
      _id: body.contactId,
      organization: organizationId,
      ...qrConsentFilter(new Date()),
    });

    if (!contact || !contact.optInSource.trim()) {
      return res.status(400).json({
        success: false,
        message: "Contact is not eligible for live testing",
      });
    }

    const suppressed = await WhatsAppSuppression.exists({
      organization: organizationId,
      phoneNumber: contact.phoneNumber,
    });

    if (suppressed) {
      return res.status(400).json({
        success: false,
        message: "Contact is suppressed",
      });
    }

    // Do not upsert: live QR sending requires preconfigured limits.
    const settings = await OrganizationQrSettings.findOneAndUpdate(
      { organization: organizationId },
      {
        $set: {
          authorizedTestContact: contact._id,
          updatedBy: req.authUser!.id,
        },
      },
      { new: true, runValidators: true },
    );

    if (!settings) {
      return res.status(409).json({
        success: false,
        message: "Organization QR limits must be configured first",
      });
    }

    await logActivity({
      actorId: req.authUser!.id,
      action: "organization.qr-test-recipient.updated",
      resourceType: "organization",
      resourceId: organizationId,
      description: "Updated authorized QR test recipient",
      changes: { contactId: String(contact._id) },
    });

    return res.json({
      success: true,
      recipient: {
        contactId: String(contact._id),
        name: contact.name,
        maskedPhone: maskPhone(contact.phoneNumber),
        eligible: true,
      },
    });
  } catch (error) {
    console.error("[QR TEST RECIPIENT PATCH]", error);
    return res.status(500).json({
      success: false,
      message: "Unable to update test recipient",
    });
  }
}

export async function deleteQrTestRecipient(req: Request, res: Response) {
  try {
    const organizationId = await getContext(req, res);
    if (!organizationId) return;

    await OrganizationQrSettings.updateOne(
      { organization: organizationId },
      {
        $set: {
          authorizedTestContact: null,
          updatedBy: req.authUser!.id,
        },
      },
    );

    await logActivity({
      actorId: req.authUser!.id,
      action: "organization.qr-test-recipient.cleared",
      resourceType: "organization",
      resourceId: organizationId,
      description: "Cleared authorized QR test recipient",
    });

    return res.json({ success: true, recipient: null });
  } catch (error) {
    console.error("[QR TEST RECIPIENT DELETE]", error);
    return res.status(500).json({
      success: false,
      message: "Unable to clear test recipient",
    });
  }
}


export async function listEligibleQrTestContacts(
  req: Request,
  res: Response,
) {
  try {
    const organizationId = await getContext(req, res);
    if (!organizationId) return;

    const search = typeof req.query.search === "string"
      ? req.query.search.trim().slice(0, 80)
      : "";

    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const contacts = await Contact.find({
      organization: organizationId,
      $and: [
        qrConsentFilter(new Date()),
        ...(search
          ? [{
              $or: [
                { name: { $regex: escaped, $options: "i" } },
                { phoneNumber: { $regex: escaped } },
              ],
            }]
          : []),
      ],
    })
      .select("_id name phoneNumber")
      .sort({ createdAt: -1 })
      .limit(100);

    const phones = contacts.map((contact) => contact.phoneNumber);

    const suppressed = await WhatsAppSuppression.find({
      organization: organizationId,
      phoneNumber: { $in: phones },
    }).select("phoneNumber");

    const suppressedPhones = new Set(
      suppressed.map((item) => item.phoneNumber),
    );

    return res.json({
      success: true,
      contacts: contacts
        .filter((contact) => !suppressedPhones.has(contact.phoneNumber))
        .map((contact) => ({
          contactId: String(contact._id),
          name: contact.name,
          maskedPhone: maskPhone(contact.phoneNumber),
        })),
    });
  } catch (error) {
    console.error("[QR TEST CONTACT SEARCH]", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load eligible test contacts",
    });
  }
}

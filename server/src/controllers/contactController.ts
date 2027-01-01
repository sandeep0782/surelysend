import { Request, Response } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import Contact from "../models/Contact";
import WhatsAppSuppression from "../models/WhatsAppSuppression";
import {
  findOrCreateGlobalContact,
} from "../services/globalContactService";

function resolveOrganization(
  req: Request,
  organizationId?: string,
): string | null {
  if (req.authUser?.role === "super-admin") {
    if (!organizationId) return null;

    return Types.ObjectId.isValid(organizationId) ? organizationId : null;
  }

  return req.authUser?.organizationId ?? null;
}

export async function listContacts(req: Request, res: Response) {
  try {
    const query = z
      .object({
        organizationId: z.string().optional(),
        page: z.coerce.number().int().min(1).default(1),
        limit: z.coerce.number().int().min(1).max(100).default(20),
        search: z.string().trim().max(100).default(""),
      })
      .safeParse(req.query);

    if (!query.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid query parameters",
      });
    }

    const { page, limit, search, organizationId } = query.data;

    const filter: Record<string, unknown> = {
      organization: { $type: "objectId" },
    };

    if (req.authUser?.role === "super-admin") {
      if (organizationId) {
        if (!Types.ObjectId.isValid(organizationId)) {
          return res.status(400).json({
            success: false,
            message: "Invalid organization ID",
          });
        }

        filter.organization = new Types.ObjectId(organizationId);
      }
    } else {
      const ownOrganization = resolveOrganization(req);

      if (!ownOrganization || !Types.ObjectId.isValid(ownOrganization)) {
        return res.status(403).json({
          success: false,
          message: "Organization access required",
        });
      }

      filter.organization = new Types.ObjectId(ownOrganization);
    }

    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      filter.$or = [
        { name: { $regex: escaped, $options: "i" } },
        { phoneNumber: { $regex: escaped } },
        { email: { $regex: escaped, $options: "i" } },
        { gender: { $regex: escaped, $options: "i" } },
        { city: { $regex: escaped, $options: "i" } },
        { state: { $regex: escaped, $options: "i" } },
      ];
    }

    const [contacts, total] = await Promise.all([
      Contact.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Contact.countDocuments(filter),
    ]);

    // EFFECTIVE WHATSAPP SUBSCRIPTION
    const suppressions = contacts.length
      ? await WhatsAppSuppression.find({
          $or: contacts.map(contact => ({
            organization: contact.organization,
            phoneNumber: contact.phoneNumber,
          })),
        }).lean()
      : [];

    const suppressionMap = new Map(
      suppressions.map(item => [
        `${item.organization}:${item.phoneNumber}`,
        item,
      ])
    );

    const effectiveContacts = contacts.map(contact => {
      const suppression = suppressionMap.get(
        `${contact.organization}:${contact.phoneNumber}`
      );

      if (!suppression) return contact;

      return {
        ...contact,
        subscriptionEnabled: false,
        optedOutAt: contact.optedOutAt ?? suppression.createdAt,
        optOutReason: contact.optOutReason || suppression.reason,
        optOutSource: contact.optOutSource || suppression.source,
      };
    });

    return res.json({
      success: true,
      contacts: effectiveContacts,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("[LIST CONTACTS ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to list contacts",
    });
  }
}

export async function createContact(req: Request, res: Response) {
  try {
    const schema = z
      .object({
        organizationId: z.string().optional(),
        phoneNumber: z
          .string()
          .trim()
          .regex(/^[1-9]\d{7,14}$/),
        name: z.string().trim().max(150).default(""),
        email: z.union([z.email(), z.literal("")]).optional(),
        gender: z.string().trim().max(30).optional(),
        city: z.string().trim().max(100).optional(),
        state: z.string().trim().max(100).optional(),
        optedIn: z.boolean().default(false),
        optInSource: z.string().trim().max(250).default(""),
        optedInAt: z.iso.datetime({ offset: true }).optional(),
      })
      .strict();

    const parsed = schema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid contact data",
        errors: parsed.error.flatten(),
      });
    }

    const organizationId = resolveOrganization(req, parsed.data.organizationId);

    if (!organizationId || !Types.ObjectId.isValid(organizationId)) {
      return res.status(400).json({
        success: false,
        message: "Valid organization ID required",
      });
    }

    const { phoneNumber, name, email, optedIn, optInSource, optedInAt , gender, city, state } = parsed.data;

    const consentDate = optedInAt ? new Date(optedInAt) : null;

    if (
      optedIn &&
      (optInSource.length < 2 || !consentDate || consentDate > new Date())
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid opt-in source and date are required",
      });
    }

    const globalContactId =
      await findOrCreateGlobalContact(phoneNumber);

    // HISTORICAL SUPPRESSION CHECK
    const suppression = await WhatsAppSuppression.findOne({
      organization: new Types.ObjectId(organizationId),
      phoneNumber,
    }).lean();

    const contact = await Contact.create({
      organization: new Types.ObjectId(organizationId),
      globalContactId,
      phoneNumber,
      name,
      email: (email ?? "").trim().toLowerCase(),
      emailOptedIn: false,
      subscriptionEnabled: !suppression,
      subscriptionStartedAt: new Date(),
      optedOutAt: suppression?.createdAt ?? null,
      optOutReason: suppression?.reason ?? "",
      optOutSource: suppression?.source ?? "",
      gender: gender ?? "",
      city: city ?? "",
      state: state ?? "",
      optedIn,
      optInSource: optedIn ? optInSource : "",
      optedInAt: optedIn ? consentDate : null,
      createdBy: req.authUser?.id,
    });

    return res.status(201).json({
      success: true,
      message: "Contact created successfully",
      contact,
    });
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      return res.status(409).json({
        success: false,
        message: "Phone number already exists in this organization",
      });
    }

    console.error("[CREATE CONTACT ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create contact",
    });
  }
}

export async function updateContact(req: Request, res: Response) {
  try {
    if (!Types.ObjectId.isValid(String(req.params.id))) {
      return res.status(400).json({
        success: false,
        message: "Invalid contact ID",
      });
    }

    const schema = z
      .object({
        name: z.string().trim().max(150).optional(),
        email: z.union([z.email(), z.literal("")]).optional(),
        gender: z.string().trim().max(30).optional(),
        city: z.string().trim().max(100).optional(),
        state: z.string().trim().max(100).optional(),
        phoneNumber: z
          .string()
          .trim()
          .regex(/^[1-9]\d{7,14}$/)
          .optional(),
        optedIn: z.boolean().optional(),
        optInSource: z.string().trim().max(250).optional(),
        optedInAt: z.iso.datetime({ offset: true }).optional(),
      })
      .strict();

    const parsed = schema.safeParse(req.body);

    if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid update data",
      });
    }

    if (parsed.data.optedIn === true) {
      const source = parsed.data.optInSource?.trim();
      const date = parsed.data.optedInAt
        ? new Date(parsed.data.optedInAt)
        : null;

      if (!source || source.length < 2 || !date || date > new Date()) {
        return res.status(400).json({
          success: false,
          message: "Valid consent source and date are required",
        });
      }
    }

    if (
      parsed.data.optedIn === undefined &&
      (parsed.data.optInSource !== undefined ||
        parsed.data.optedInAt !== undefined)
    ) {
      return res.status(400).json({
        success: false,
        message: "Include optedIn when updating consent",
      });
    }

    const updateData = { ...parsed.data };
    if (updateData.email !== undefined) {
      updateData.email = updateData.email.trim().toLowerCase();
    }

    if (updateData.optedIn === false) {
      updateData.optInSource = "";
    }

    if (updateData.phoneNumber !== undefined) {
      const globalContactId =
        await findOrCreateGlobalContact(
          updateData.phoneNumber
        );

      Object.assign(updateData, { globalContactId });
    }

    const ownOrganization = req.authUser?.organizationId;

    if (
      req.authUser?.role !== "super-admin" &&
      (!ownOrganization || !Types.ObjectId.isValid(ownOrganization))
    ) {
      return res.status(403).json({
        success: false,
        message: "Organization access required",
      });
    }

    const contact = await Contact.findOneAndUpdate(
      {
        _id: req.params.id,
        organization:
          req.authUser?.role === "super-admin"
            ? { $type: "objectId" }
            : new Types.ObjectId(ownOrganization!),
        isActive: true,
      },
      {
        $set: {
          ...updateData,
          updatedBy: req.authUser?.id,
        },
      },
      { returnDocument: "after", runValidators: true },
    );

    if (!contact) {
      return res.status(404).json({
        success: false,
        message: "Contact not found",
      });
    }

    return res.json({
      success: true,
      message: "Contact updated successfully",
      contact,
    });
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      return res.status(409).json({
        success: false,
        message: "Phone number already exists in this organization",
      });
    }

    console.error("[UPDATE CONTACT ERROR]", error);
    return res.status(500).json({
      success: false,
      message: "Unable to update contact",
    });
  }
}

export async function deleteContact(req: Request, res: Response) {
  try {
    if (!Types.ObjectId.isValid(String(req.params.id))) {
      return res.status(400).json({
        success: false,
        message: "Invalid contact ID",
      });
    }

    const ownOrganization = req.authUser?.organizationId;

    if (
      req.authUser?.role !== "super-admin" &&
      (!ownOrganization || !Types.ObjectId.isValid(ownOrganization))
    ) {
      return res.status(403).json({
        success: false,
        message: "Organization access required",
      });
    }

    const contact = await Contact.findOneAndUpdate(
      {
        _id: req.params.id,
        organization:
          req.authUser?.role === "super-admin"
            ? { $type: "objectId" }
            : new Types.ObjectId(ownOrganization!),
        isActive: true,
      },
      {
        $set: {
          isActive: false,
          optedIn: false,
          optInSource: "",
          optedInAt: null,
          updatedBy: req.authUser?.id,
        },
      },
      { returnDocument: "after" },
    );

    if (!contact) {
      return res.status(404).json({
        success: false,
        message: "Active contact not found",
      });
    }

    return res.json({
      success: true,
      message: "Contact deactivated successfully",
    });
  } catch (error) {
    console.error("[DELETE CONTACT ERROR]", error);
    return res.status(500).json({
      success: false,
      message: "Unable to delete contact",
    });
  }
}


// Bulk opt-in across all organizations, independent of pagination.
// Only records with existing consent evidence are eligible.

export async function bulkOptInContacts(req: Request, res: Response) {
  try {
    if (req.authUser?.role !== "super-admin") {
      return res.status(403).json({
        success: false,
        message: "Super Admin access required",
      });
    }

    const parsed = z.object({
      organizationId: z.string().optional(),
      confirm: z.literal(true),
    }).strict().safeParse(req.body);

    if (
      !parsed.success ||
      (parsed.data.organizationId &&
        !Types.ObjectId.isValid(parsed.data.organizationId))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid bulk approval request",
      });
    }

    const filter: Record<string, unknown> = {
      isActive: true,
      optedIn: false,
      consentStatus: { $ne: "opted_out" },
      subscriptionEnabled: { $ne: false },
      optedOutAt: null,
      // EXISTING CONSENT EVIDENCE REQUIRED
      optInSource: {
        $type: "string",
        $regex: /\\S/,
        $ne: "admin_verified_existing_consent",
      },
      optedInAt: {
        $type: "date",
        $lte: new Date(),
      },
    };

    if (parsed.data.organizationId) {
      filter.organization = new Types.ObjectId(
        parsed.data.organizationId
      );
    }

    const approvedAt = new Date();
    let updated = 0;
    let excludedSuppressed = 0;

    const cursor = Contact.collection.find(filter, {
      projection: {
        _id: 1,
        organization: 1,
        phoneNumber: 1,
      },
    });

    for await (const contact of cursor) {
      const suppressed = await WhatsAppSuppression.exists({
        organization: contact.organization,
        phoneNumber: contact.phoneNumber,
      });

      if (suppressed) {
        excludedSuppressed++;
        continue;
      }

      const result = await Contact.collection.updateOne(
        {
          _id: contact._id,
          organization: contact.organization,
          isActive: true,
          optedIn: false,
          consentStatus: { $ne: "opted_out" },
          subscriptionEnabled: { $ne: false },
          optedOutAt: null,
          optInSource: {
            $type: "string",
            $regex: /\\S/,
            $ne: "admin_verified_existing_consent",
          },
          optedInAt: {
            $type: "date",
            $lte: approvedAt,
          },
        },
        {
          $set: {
            optedIn: true,
            consentStatus: "opted_in",
            consentApprovedAt: approvedAt,
            consentApprovedBy: new Types.ObjectId(req.authUser.id),
            updatedBy: new Types.ObjectId(req.authUser.id),
          },
        }
      );

      updated += result.modifiedCount;
    }

    return res.json({
      success: true,
      updated,
      excludedSuppressed,
      message: "WhatsApp consent approval completed",
    });
  } catch (error) {
    console.error("[BULK CONSENT APPROVAL]", error);
    return res.status(500).json({
      success: false,
      message: "Unable to approve WhatsApp consent",
    });
  }
}

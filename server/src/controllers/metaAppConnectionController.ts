import {
  encryptDiscoveryToken,
} from "../services/metaDiscoveryCredentialService";

import {
  verifyMetaDiscoveryToken,
} from "../services/metaTokenVerificationService";

import {
  decryptMetaAppSecret,
} from "../services/metaCredentialService";

import type { Request, Response } from "express";
import { Types } from "mongoose";
import { z } from "zod";

import MetaAppConnection from "../models/MetaAppConnection";
import { Organization } from "../models/Organization";
import { logActivity } from "../services/activityLogService";

import {
  encryptMetaAppSecret,
  metaSecretContext,
  generateWebhookKey,
  generateWebhookVerifyToken,
  hashWebhookVerifyToken,
} from "../services/metaCredentialService";

const createSchema = z.object({
  organization: z.string().refine(
    (value) => Types.ObjectId.isValid(value),
  ),
  appName: z.string().trim().min(2).max(120),
  metaAppId: z.string().trim().regex(/^\d{5,32}$/),
  appSecret: z.string().trim().regex(/^[a-fA-F0-9]{32}$/),
}).strict();

const PUBLIC_FIELDS = [
  "_id",
  "organization",
  "appName",
  "metaAppId",
  "webhookKey",
  "status",
  "webhookVerifiedAt",
  "discoveryTokenUpdatedAt",
  "isActive",
  "createdAt",
  "updatedAt",
].join(" ");

function publicConnection(connection: any) {
  return {
    _id: connection._id,
    organization: connection.organization,
    appName: connection.appName,
    metaAppId: connection.metaAppId,
    webhookKey: connection.webhookKey,
    callbackPath:
      `/api/webhooks/whatsapp/${connection.webhookKey}`,
    status: connection.status,
    webhookVerifiedAt: connection.webhookVerifiedAt,
    discoveryTokenConfigured: Boolean(connection.discoveryTokenUpdatedAt),
    isActive: connection.isActive,
    createdAt: connection.createdAt,
    updatedAt: connection.updatedAt,
  };
}

export async function listMetaAppConnections(
  req: Request,
  res: Response,
) {
  try {
    const organization = req.query.organization;

    if (
      organization !== undefined &&
      (
        typeof organization !== "string" ||
        !Types.ObjectId.isValid(organization)
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid organization ID.",
      });
    }

    const filter = organization
      ? { organization }
      : {};

    const connections = await MetaAppConnection
      .find(filter)
      .select(PUBLIC_FIELDS)
      .populate("organization", "name slug status")
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      connections: connections.map(publicConnection),
      total: connections.length,
    });

  } catch {
    return res.status(500).json({
      success: false,
      message: "Unable to load Meta App connections.",
    });
  }
}

export async function getMetaAppConnection(
  req: Request,
  res: Response,
) {
  try {
    const id = String(req.params.id);

    if (!Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Meta App connection ID.",
      });
    }

    const connection = await MetaAppConnection
      .findById(id)
      .select(PUBLIC_FIELDS)
      .populate("organization", "name slug status")
      .lean();

    if (!connection) {
      return res.status(404).json({
        success: false,
        message: "Meta App connection not found.",
      });
    }

    return res.json({
      success: true,
      connection: publicConnection(connection),
    });

  } catch {
    return res.status(500).json({
      success: false,
      message: "Unable to load Meta App connection.",
    });
  }
}

export async function createMetaAppConnection(
  req: Request,
  res: Response,
) {
  try {
    const parsed = createSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid Meta App configuration.",
      });
    }

    const data = parsed.data;

    const organization = await Organization.findOne({
      _id: data.organization,
      status: "active",
    });

    if (!organization) {
      return res.status(400).json({
        success: false,
        message: "Select an active organization.",
      });
    }

    if (!req.authUser?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    // Enforce uniqueness at database level before saving.
    await MetaAppConnection.createIndexes();

    const existing = await MetaAppConnection.exists({
      metaAppId: data.metaAppId,
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "This Meta App is already registered.",
      });
    }

    const webhookKey = generateWebhookKey();

    const verifyToken = generateWebhookVerifyToken();

    const credentials = encryptMetaAppSecret(
      data.appSecret,
      metaSecretContext(
        String(organization._id),
        data.metaAppId,
        webhookKey,
      ),
    );

    const connection = await MetaAppConnection.create({
      organization: organization._id,
      appName: data.appName,
      metaAppId: data.metaAppId,
      ...credentials,
      webhookKey,
      webhookVerifyTokenHash:
        hashWebhookVerifyToken(verifyToken),
      status: "pending",
      createdBy: req.authUser.id,
    });

    return res.status(201).json({
      success: true,
      message: "Meta App configuration saved.",
      connection: publicConnection(connection),
      webhookVerifyToken: verifyToken,
    });

  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === 11000
    ) {
      return res.status(409).json({
        success: false,
        message: "Meta App connection already exists.",
      });
    }

    // Never log credential objects or request bodies.
    return res.status(500).json({
      success: false,
      message: "Unable to save Meta App connection.",
    });
  }
}


const rotateSecretSchema = z.object({
  appSecret: z.string().trim().regex(/^[a-fA-F0-9]{32}$/),
}).strict();

export async function rotateMetaAppSecret(
  req: Request,
  res: Response,
) {
  try {
    const id = String(req.params.id);
    const parsed = rotateSecretSchema.safeParse(req.body);

    if (!Types.ObjectId.isValid(id) || !parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid Meta App ID or App Secret.",
      });
    }

    const connection = await MetaAppConnection.findById(id);

    if (!connection) {
      return res.status(404).json({
        success: false,
        message: "Meta App connection not found.",
      });
    }

    const credentials = encryptMetaAppSecret(
      parsed.data.appSecret,
      metaSecretContext(
        String(connection.organization),
        connection.metaAppId,
        connection.webhookKey,
      ),
    );

    const result = await MetaAppConnection.updateOne(
      { _id: connection._id },
      { $set: credentials },
      { runValidators: true },
    );

    if (result.matchedCount !== 1) {
      return res.status(404).json({
        success: false,
        message: "Meta App connection not found.",
      });
    }

    return res.json({
      success: true,
      message: "Meta App Secret updated.",
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Unable to update Meta App Secret.",
    });
  }
}

export async function rotateMetaWebhookToken(
  req: Request,
  res: Response,
) {
  try {
    const id = String(req.params.id);

    if (!Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Meta App connection ID.",
      });
    }

    const token = generateWebhookVerifyToken();

    const connection = await MetaAppConnection.findOneAndUpdate(
      { _id: id },
      {
        $set: {
          webhookVerifyTokenHash:
            hashWebhookVerifyToken(token),
          webhookVerifiedAt: null,
          status: "pending",
        },
      },
      { new: true, runValidators: true },
    ).select(PUBLIC_FIELDS);

    if (!connection) {
      return res.status(404).json({
        success: false,
        message: "Meta App connection not found.",
      });
    }

    return res.json({
      success: true,
      message: "Webhook verification token regenerated.",
      connection: publicConnection(connection),
      webhookVerifyToken: token,
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Unable to regenerate verification token.",
    });
  }
}


const updateMetaAppSchema = z.object({
  appName: z.string().trim().min(2).max(120).optional(),
  isActive: z.boolean().optional(),
}).strict().refine(
  (data) => Object.keys(data).length > 0,
  { message: "No changes supplied." },
);

export async function updateMetaAppConnection(
  req: Request,
  res: Response,
) {
  try {
    const id = String(req.params.id);
    const parsed = updateMetaAppSchema.safeParse(req.body);

    if (!Types.ObjectId.isValid(id) || !parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid Meta App configuration.",
      });
    }

    const connection = await MetaAppConnection.findById(id);

    if (!connection) {
      return res.status(404).json({
        success: false,
        message: "Meta App connection not found.",
      });
    }

    if (parsed.data.isActive === true) {
      const organization = await Organization.exists({
        _id: connection.organization,
        status: "active",
      });

      if (!organization) {
        return res.status(400).json({
          success: false,
          message: "Cannot activate an app for an inactive organization.",
        });
      }
    }

    const updated = await MetaAppConnection.findOneAndUpdate(
      { _id: connection._id },
      { $set: parsed.data },
      { new: true, runValidators: true },
    ).select(PUBLIC_FIELDS);

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Meta App connection not found.",
      });
    }

    await logActivity({
      actorId: req.authUser!.id,
      action: "update",
      resourceType: "MetaAppConnection",
      resourceId: String(updated._id),
      description: "Meta App configuration updated.",
      changes: parsed.data,
    });

    return res.json({
      success: true,
      message: "Meta App configuration updated.",
      connection: publicConnection(updated),
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Unable to update Meta App configuration.",
    });
  }
}


const discoveryTokenSchema = z.object({
  accessToken: z.string().trim().min(20).max(8192),
}).strict();

export async function configureMetaDiscoveryToken(
  req: Request,
  res: Response,
) {
  try {
    const id = String(req.params.id);
    const parsed = discoveryTokenSchema.safeParse(req.body);

    if (!Types.ObjectId.isValid(id) || !parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid Meta App connection or access token.",
      });
    }

    const connection = await MetaAppConnection.findOne({
      _id: id,
      isActive: true,
    }).select(
      "+appSecretEncrypted +appSecretIv +appSecretAuthTag",
    );

    if (!connection) {
      return res.status(404).json({
        success: false,
        message: "Active Meta App connection not found.",
      });
    }

    const organization = await Organization.exists({
      _id: connection.organization,
      status: "active",
    });

    if (!organization) {
      return res.status(403).json({
        success: false,
        message: "Organization is inactive.",
      });
    }

    const appSecret = decryptMetaAppSecret(
      {
        appSecretEncrypted: connection.appSecretEncrypted,
        appSecretIv: connection.appSecretIv,
        appSecretAuthTag: connection.appSecretAuthTag,
      },
      metaSecretContext(
        String(connection.organization),
        connection.metaAppId,
        connection.webhookKey,
      ),
    );

    try {
      await verifyMetaDiscoveryToken({
        metaAppId: connection.metaAppId,
        appSecret,
        accessToken: parsed.data.accessToken,
      });
    } catch {
      return res.status(400).json({
        success: false,
        message:
          "Meta token verification failed. Check App ownership, expiry and permissions.",
      });
    }

    const credentials = encryptDiscoveryToken(
      parsed.data.accessToken,
      connection,
    );

    const result = await MetaAppConnection.updateOne(
      {
        _id: connection._id,
        organization: connection.organization,
        isActive: true,
        appSecretEncrypted: connection.appSecretEncrypted,
        appSecretIv: connection.appSecretIv,
        appSecretAuthTag: connection.appSecretAuthTag,
      },
      { $set: credentials },
      { runValidators: true },
    );

    if (result.matchedCount !== 1) {
      return res.status(409).json({
        success: false,
        message: "Meta App configuration changed. Please retry.",
      });
    }

    await logActivity({
      actorId: req.authUser!.id,
      action: "update",
      resourceType: "MetaAppConnection",
      resourceId: String(connection._id),
      description: "Meta discovery access token configured.",
    });

    return res.json({
      success: true,
      message: "Meta discovery access token configured successfully.",
      discoveryTokenConfigured: true,
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Unable to configure Meta discovery token.",
    });
  }
}

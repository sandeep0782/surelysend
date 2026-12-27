import type { Request, Response } from "express";
import { Types } from "mongoose";
import WhatsAppAccount from "../models/WhatsAppAccount";
import { decryptWhatsAppToken } from "../services/metaWhatsAppService";
import {
  assertMetaAppEligible,
  MetaAppEligibilityError,
} from "../services/metaAppEligibilityService";

export async function listApprovedTemplates(req: Request, res: Response) {
  try {
    const id = String(req.params.id);

    if (!Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid WhatsApp account ID.",
      });
    }

    const authUser = req.authUser;

    if (!authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (
      !["super-admin", "organization-admin", "campaign-manager", "viewer"].includes(
        authUser.role,
      )
    ) {
      return res.status(403).json({
        success: false,
        message: "Template access denied.",
      });
    }

    if (authUser.role !== "super-admin" && !authUser.organizationId) {
      return res.status(403).json({
        success: false,
        message: "Organization access required.",
      });
    }

    const accountFilter: {
      _id: Types.ObjectId;
      status: "connected";
      isActive: boolean;
      organization?: Types.ObjectId;
    } = {
      _id: new Types.ObjectId(id),
      status: "connected",
      isActive: true,
      ...(authUser.role !== "super-admin"
        ? { organization: new Types.ObjectId(authUser.organizationId!) }
        : {}),
    };

    const account = await WhatsAppAccount.findOne(accountFilter).select(
      "+accessTokenEncrypted +accessTokenIv +accessTokenAuthTag",
    );

    if (!account) {
      return res.status(404).json({
        success: false,
        message: "Connected WhatsApp account not found.",
      });
    }

    try {
      await assertMetaAppEligible(account);
    } catch (error) {
      if (error instanceof MetaAppEligibilityError) {
        return res.status(403).json({
          success: false,
          message: error.message,
        });
      }

      throw error;
    }

    const token = decryptWhatsAppToken(account);
    const version = process.env.META_GRAPH_API_VERSION || "v23.0";

    const templates: Array<{
      id: string;
      name: string;
      language: string;
      category: string;
      status: string;
      components: unknown[];
    }> = [];

    let next: string | null =
      `https://graph.facebook.com/${version}/${account.wabaId}` +
      `/message_templates?fields=id,name,language,category,status,components&limit=100`;

    for (let page = 0; next && page < 20; page++) {
      const response: Response | any = await fetch(next, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(15000),
      });

      const data = await response.json();

      if (!response.ok) {
        return res.status(502).json({
          success: false,
          message: "Unable to retrieve templates from Meta.",
          metaError: {
            code: data.error?.code,
            type: data.error?.type,
            message: "Meta rejected the template request.",
          },
        });
      }

      for (const template of data.data || []) {
        if (template.status === "APPROVED") {
          templates.push({
            id: template.id,
            name: template.name,
            language: template.language,
            category: template.category,
            status: template.status,
            components: template.components || [],
          });
        }
      }

      const candidate = data.paging?.next;
      if (candidate) {
        const url = new URL(candidate);
        if (
          url.protocol !== "https:" ||
          url.hostname !== "graph.facebook.com"
        ) {
          break;
        }
        next = url.toString();
      } else {
        next = null;
      }
    }

    return res.json({ success: true, templates });
  } catch (error) {
    console.error("[LIST WHATSAPP TEMPLATES ERROR] Request failed.");
    return res.status(500).json({
      success: false,
      message: "Unable to load WhatsApp templates.",
    });
  }
}

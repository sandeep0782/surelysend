import { isDeepStrictEqual } from "node:util";
import { emailTemplatePresetsV2 } from "../data/emailTemplatePresetsV2.js";
import { EmailTemplateLibrary } from "../models/EmailTemplateLibrary.js";
import { emailTemplatePresets } from "../data/emailTemplatePresets.js";

let initialization: Promise<void> | null = null;

export function ensureEmailTemplateLibrary(): Promise<void> {
  if (!initialization) {
    initialization = (async () => {

      for (const upgraded of emailTemplatePresetsV2) {
        const legacy = emailTemplatePresets.find(
          item => item.key === upgraded.key
        );

        if (!legacy) continue;

        const current = await EmailTemplateLibrary
          .findOne({ key: upgraded.key })
          .lean();

        if (!current) {
          const now = new Date();

          await EmailTemplateLibrary.updateOne(
            { key: upgraded.key },
            {
              $setOnInsert: {
                ...upgraded,
                isSystemTemplate: true,
                createdAt: now,
                updatedAt: now,
              },
            },
            {
              upsert: true,
              timestamps: false,
            }
          );

          continue;
        }

        // Only upgrade unchanged built-in templates.
        // Never reset customized or unpublished designs.
        const unchanged =
          current.isSystemTemplate === true &&
          current.name === legacy.name &&
          current.category === legacy.category &&
          current.subject === legacy.subject &&
          current.description === legacy.description &&
          current.templateType === legacy.templateType &&
          current.layout === legacy.layout &&
          current.accentColor === legacy.accentColor &&
          isDeepStrictEqual(
            current.designBlocks,
            legacy.designBlocks
          );

        if (!unchanged || !current.updatedAt) continue;

        await EmailTemplateLibrary.updateOne(
          {
            _id: current._id,
            updatedAt: current.updatedAt,
            isSystemTemplate: true,
          },
          {
            $set: {
              accentColor: upgraded.accentColor,
              designBlocks: upgraded.designBlocks,
            },
          },
          { runValidators: true }
        );
      }
    })().catch(error => {
      initialization = null;
      throw error;
    });
  }

  return initialization;
}

export async function listEmailTemplateLibrary(
  includeInactive = false
) {
  await ensureEmailTemplateLibrary();

  return EmailTemplateLibrary.find(
    includeInactive ? {} : { isActive: true }
  )
    .sort({ category: 1, name: 1 })
    .limit(500)
    .lean();
}

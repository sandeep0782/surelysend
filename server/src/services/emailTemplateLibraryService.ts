import { EmailTemplateLibrary } from "../models/EmailTemplateLibrary.js";
import { emailTemplatePresets } from "../data/emailTemplatePresets.js";

let initialization: Promise<void> | null = null;

export function ensureEmailTemplateLibrary(): Promise<void> {
  if (!initialization) {
    initialization = (async () => {
      await EmailTemplateLibrary.bulkWrite(
        emailTemplatePresets.map(preset => ({
          updateOne: {
            filter: { key: preset.key },
            update: {
              $setOnInsert: {
                ...preset,
                isSystemTemplate: true,
              },
            },
            upsert: true,
          },
        })),
        { ordered: false }
      );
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

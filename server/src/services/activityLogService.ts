import { ActivityLog } from "../models/ActivityLog.js";

interface LogActivityInput {
  actorId: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  description: string;
  changes?: Record<string, unknown>;
}

export async function logActivity(input: LogActivityInput): Promise<void> {
  try {
    await ActivityLog.create({
      actor: input.actorId,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId ?? "",
      description: input.description,
      changes: input.changes ?? {},
    });
  } catch (error) {
    console.error("[ActivityLog] Failed to write audit log:", error);
  }
}

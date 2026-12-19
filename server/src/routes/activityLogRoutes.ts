import { Router } from "express";
import { ActivityLog } from "../models/ActivityLog.js";
import {
  authenticateUser,
  requireSuperAdmin,
} from "../middleware/authMiddleware.js";

const router = Router();

router.use(authenticateUser, requireSuperAdmin);

router.get("/", async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

    const filter: Record<string, unknown> = {};

    if (typeof req.query.action === "string" && req.query.action.trim()) {
      filter.action = req.query.action.trim();
    }

    if (
      typeof req.query.resourceType === "string" &&
      req.query.resourceType.trim()
    ) {
      filter.resourceType = req.query.resourceType.trim();
    }

    // Date-only values are interpreted in Asia/Kolkata (UTC+05:30).
    const fromDate = req.query.fromDate;
    const toDate = req.query.toDate;

    const validDate = (value: string) => {
      if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return false;
      const parsed = new Date(`${value}T00:00:00+05:30`);
      return (
        !Number.isNaN(parsed.getTime()) &&
        parsed.toLocaleDateString("en-CA", {
          timeZone: "Asia/Kolkata",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }) === value
      );
    };

    for (const value of [fromDate, toDate]) {
      if (value !== undefined &&
          (typeof value !== "string" || !validDate(value))) {
        return res.status(400).json({
          success: false,
          message: "Invalid date. Use YYYY-MM-DD.",
        });
      }
    }

    if (
      typeof fromDate === "string" &&
      typeof toDate === "string" &&
      fromDate > toDate
    ) {
      return res.status(400).json({
        success: false,
        message: "From Date cannot be after To Date.",
      });
    }

    if (fromDate || toDate) {
      const createdAt: Record<string, Date> = {};

      if (typeof fromDate === "string") {
        createdAt.$gte = new Date(`${fromDate}T00:00:00+05:30`);
      }

      if (typeof toDate === "string") {
        const nextDay = new Date(`${toDate}T00:00:00+05:30`);
        nextDay.setUTCDate(nextDay.getUTCDate() + 1);
        createdAt.$lt = nextDay;
      }

      filter.createdAt = createdAt;
    }

    const [logs, total] = await Promise.all([
      ActivityLog.find(filter)
        .populate("actor", "name email role")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      ActivityLog.countDocuments(filter),
    ]);

    res.json({
      success: true,
      logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("[ActivityLog] Fetch error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch activity logs",
    });
  }
});

export default router;

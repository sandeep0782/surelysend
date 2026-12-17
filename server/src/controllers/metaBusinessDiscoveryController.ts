import { Request, Response } from "express";
import { discoverMetaBusiness } from "../services/metaBusinessDiscoveryService";

export async function getMetaBusinessDetails(
  req: Request,
  res: Response,
): Promise<void> {
  res.setHeader("Cache-Control", "no-store");

  try {
    const { businessPortfolioId } = req.query;

    if (
      typeof businessPortfolioId !== "string" ||
      !/^\d+$/.test(businessPortfolioId)
    ) {
      res.status(400).json({
        success: false,
        message: "Valid Business Portfolio ID is required.",
      });
      return;
    }

    const accessToken = process.env.META_ACCESS_TOKEN?.trim();

    if (!accessToken) {
      res.status(503).json({
        success: false,
        message: "Meta access token is not configured.",
      });
      return;
    }

    const details = await discoverMetaBusiness(
      businessPortfolioId,
      accessToken,
    );

    res.status(200).json({
      success: true,
      data: details,
    });
  } catch (error) {
    console.error("[META BUSINESS DISCOVERY]", error);

    res.status(502).json({
      success: false,
      message: "Unable to retrieve Meta Business details. Check server logs.",
    });
  }
}

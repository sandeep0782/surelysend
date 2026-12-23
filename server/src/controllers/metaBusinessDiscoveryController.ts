import { Request, Response } from "express";
import { discoverMetaBusiness } from "../services/metaBusinessDiscoveryService";
import { resolveMetaDiscoveryAccess } from "../services/metaDiscoveryAccessService";


export async function getMetaBusinessDetails(
  req: Request,
  res: Response,
): Promise<void> {
  res.setHeader("Cache-Control", "no-store");

  try {
    const {
      businessPortfolioId,
      organizationId,
      metaAppConnectionId,
    } = req.query;

    if (req.authUser?.role !== "super-admin") {
      res.status(403).json({
        success: false,
        message: "Super Admin access required.",
      });
      return;
    }

    if (
      typeof organizationId !== "string" ||
      typeof metaAppConnectionId !== "string"
    ) {
      res.status(400).json({
        success: false,
        message: "Select an organization and Meta App connection.",
      });
      return;
    }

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

    let accessToken: string;

    try {
      accessToken = await resolveMetaDiscoveryAccess(
        organizationId,
        metaAppConnectionId,
      );
    } catch {
      res.status(400).json({
        success: false,
        message: "Active Meta App and valid discovery credentials required.",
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
    console.error("[META BUSINESS DISCOVERY] Request failed.");

    res.status(502).json({
      success: false,
      message: "Unable to retrieve Meta Business details.",
    });
  }
}

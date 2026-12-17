import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db";
import Campaign from "../models/Campaign";
import CampaignRecipient from "../models/CampaignRecipient";
import CampaignRun from "../models/CampaignRun";

async function main() {
  try {
    await connectDB();

    const drafts = await Campaign.find({ status: "draft" }).lean();

    console.log("\n===== DRAFT CAMPAIGNS =====");

    for (const campaign of drafts) {
      const recipientCount = await CampaignRecipient.countDocuments({
        campaign: campaign._id,
      });

      const runCount = await CampaignRun.countDocuments({
        campaign: campaign._id,
      });

      console.log({
        id: campaign._id.toString(),
        name: campaign.name,
        organization: campaign.organization?.toString() || "MISSING",
        recipients: recipientCount,
        runs: runCount,
        createdAt: campaign.createdAt,
      });
    }

    console.log("\n===== SUMMARY =====");
    console.log("Total draft campaigns:", drafts.length);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch(console.error);

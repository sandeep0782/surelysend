import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db";
import Campaign from "../models/Campaign";
import CampaignRecipient from "../models/CampaignRecipient";
import CampaignRun from "../models/CampaignRun";

async function main() {
  try {
    await connectDB();

    const drafts = await Campaign.find({ status: "draft" }).select("_id name");

    const ids = drafts.map((campaign) => campaign._id);

    if (!ids.length) {
      console.log("No draft campaigns found.");
      return;
    }

    // Safety: never delete drafts that have campaign runs.
    const runs = await CampaignRun.countDocuments({
      campaign: { $in: ids },
    });

    if (runs > 0) {
      throw new Error(
        `${runs} campaign runs exist. Deletion cancelled.`
      );
    }

    console.log("Draft campaigns to delete:", drafts.length);

    // Delete only recipients belonging to these draft campaigns.
    const recipients = await CampaignRecipient.deleteMany({
      campaign: { $in: ids },
    });

    const deleted = await Campaign.deleteMany({
      _id: { $in: ids },
      status: "draft",
    });

    console.log("\n===== DELETION COMPLETE =====");
    console.log("Campaigns deleted:", deleted.deletedCount);
    console.log("Recipients deleted:", recipients.deletedCount);

    console.log(
      "Other campaign statuses were not targeted."
    );
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error("[DRAFT DELETION ERROR]", error);
  process.exitCode = 1;
});

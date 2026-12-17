import "dotenv/config";
import mongoose from "mongoose";
import { User } from "../models/User";

async function migrateSuperAdmin() {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error("MONGODB_URI is missing");
  }

  await mongoose.connect(mongoUri);

  try {
    const result = await User.collection.updateMany(
      { role: "super_admin" },
      {
        $set: {
          role: "super-admin",
          organization: null,
        },
        $unset: {
          organizationId: "",
          isActive: "",
        },
      },
    );

    console.log("Matched users:", result.matchedCount);
    console.log("Updated users:", result.modifiedCount);
  } finally {
    await mongoose.disconnect();
  }
}

migrateSuperAdmin().catch((error) => {
  console.error("Migration failed:", error);
  process.exitCode = 1;
});

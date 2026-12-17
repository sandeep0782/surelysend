import "dotenv/config";
import mongoose from "mongoose";
import { User } from "../models/User";

async function activateSuperAdmin() {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error("MONGODB_URI is missing");
  }

  await mongoose.connect(mongoUri);

  try {
    const users = await User.find({
      role: "super-admin",
    }).select("+passwordHash");

    if (users.length !== 1) {
      throw new Error(
        `Expected exactly one Super Admin; found ${users.length}.`,
      );
    }

    const user = users[0];

    if (!user.passwordHash) {
      throw new Error("Super Admin has no password hash.");
    }

    if (user.status === "active") {
      console.log("Super Admin is already active.");
      return;
    }

    if (user.status !== "inactive") {
      throw new Error(
        `Cannot activate account with status: ${user.status}`,
      );
    }

    user.status = "active";
    await user.save();

    console.log("Super Admin activated successfully.");
    console.log("Role:", user.role);
    console.log("Status:", user.status);
  } finally {
    await mongoose.disconnect();
  }
}

activateSuperAdmin().catch((error) => {
  console.error("Activation failed:", error);
  process.exitCode = 1;
});

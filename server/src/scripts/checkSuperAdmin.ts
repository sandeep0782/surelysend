import "dotenv/config";
import mongoose from "mongoose";
import { User } from "../models/User";


async function checkSuperAdmin() {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error("MONGODB_URI is missing");
  }

  await mongoose.connect(mongoUri);

  try {
    const user = await User.findOne({
      role: "super-admin",
    }).select("+passwordHash");

    if (!user) {
      console.log("Super Admin account not found.");
      return;
    }

    console.log({
      accountFound: true,
      role: user.role,
      status: user.status,
      hasPasswordHash:
        typeof user.passwordHash === "string" && user.passwordHash.length > 0,
      passwordHashType: user.passwordHash?.startsWith("$argon2")
        ? "argon2"
        : /^\$2[aby]\$/.test(user.passwordHash ?? "")
          ? "bcrypt"
          : "unknown-or-missing",
    });
  } finally {
    await mongoose.disconnect();
  }
}

checkSuperAdmin().catch((error) => {
  console.error("Verification failed:", error);
  process.exitCode = 1;
});

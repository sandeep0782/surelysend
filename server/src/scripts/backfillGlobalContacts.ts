import "dotenv/config";
import mongoose from "mongoose";
import Contact from "../models/Contact";
import GlobalContact from "../models/GlobalContact";
import { findOrCreateGlobalContact } from "../services/globalContactService";

async function main() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error("MONGODB_URI is missing");
  }

  await mongoose.connect(uri);

  console.log("Connected to MongoDB");
  console.log("Database:", mongoose.connection.name);

  let processed = 0;
  let linked = 0;
  let invalid = 0;

  try {
    const cursor = Contact.find({})
      .select("_id phoneNumber globalContactId")
      .lean()
      .cursor();

    for await (const contact of cursor) {
      processed++;

      const phone = String(contact.phoneNumber ?? "").trim();

      if (!/^[1-9]\d{7,14}$/.test(phone)) {
        invalid++;
        console.warn("Invalid phone:", contact._id);
        continue;
      }

      const globalId = await findOrCreateGlobalContact(phone);

      if (String(contact.globalContactId ?? "") !== String(globalId)) {
        const result = await Contact.updateOne(
          { _id: contact._id, phoneNumber: contact.phoneNumber },
          { $set: { globalContactId: globalId } }
        );

        linked += result.modifiedCount;
      }
    }

    const globalCount = await GlobalContact.countDocuments();

    console.log({
      processed,
      linked,
      invalid,
      globalCount,
    });
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error("Migration failed:", error);
  process.exitCode = 1;
});

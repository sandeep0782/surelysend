import "dotenv/config";
import mongoose from "mongoose";
import Contact from "../models/Contact";
import GlobalContact from "../models/GlobalContact";

async function main() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error("MONGODB_URI missing");
  }

  await mongoose.connect(uri);

  try {
    console.log("Database:", mongoose.connection.name);

    const totalContacts = await Contact.countDocuments();
    const totalGlobal = await GlobalContact.countDocuments();

    const unlinked = await Contact.countDocuments({
      $or: [
        { globalContactId: null },
        { globalContactId: { $exists: false } },
      ],
    });

    const phone = "919650070010";

    const global = await GlobalContact.findOne({
      phoneNumber: phone,
    }).lean();

    const contacts = await Contact.find({
      phoneNumber: phone,
    })
      .select("organization globalContactId")
      .lean();

    const mismatches = await Contact.aggregate([
      {
        $lookup: {
          from: GlobalContact.collection.name,
          localField: "globalContactId",
          foreignField: "_id",
          as: "global",
        },
      },
      {
        $match: {
          $expr: {
            $ne: [
              "$phoneNumber",
              { $arrayElemAt: ["$global.phoneNumber", 0] },
            ],
          },
        },
      },
      { $count: "total" },
    ]);

    console.log({
      totalContacts,
      totalGlobal,
      unlinked,
      incorrectLinks: mismatches[0]?.total ?? 0,
      samplePhone: phone,
      globalRecordExists: Boolean(global),
      organizationContacts: contacts.length,
      allLinkedToSameGlobal:
        Boolean(global) &&
        contacts.length > 0 &&
        contacts.every(
          (c) =>
            String(c.globalContactId) === String(global?._id)
        ),
    });
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

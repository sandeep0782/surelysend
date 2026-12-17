import { Types } from "mongoose";
import Contact from "../models/Contact";
import GlobalContact from "../models/GlobalContact";

export async function findOrCreateGlobalContact(
  phoneNumber: string
): Promise<Types.ObjectId> {
  const phone = phoneNumber.trim();

  if (!/^[1-9]\d{7,14}$/.test(phone)) {
    throw new Error("Invalid phone number");
  }

  const globalContact = await GlobalContact.findOneAndUpdate(
    { phoneNumber: phone },
    {
      $setOnInsert: {
        phoneNumber: phone,
      },
    },
    {
      upsert: true,
      returnDocument: "after",
      setDefaultsOnInsert: true,
    }
  );

  if (!globalContact) {
    throw new Error("Unable to create global contact");
  }

  return globalContact._id as Types.ObjectId;
}

export async function linkOrganizationContact(
  contactId: Types.ObjectId | string,
  phoneNumber: string
): Promise<void> {
  const globalContactId =
    await findOrCreateGlobalContact(phoneNumber);

  await Contact.updateOne(
    {
      _id: contactId,
      phoneNumber,
    },
    {
      $set: {
        globalContactId,
      },
    }
  );
}

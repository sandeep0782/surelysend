import mongoose from "mongoose";

import {
  recoverCommunicationPreferences,
} from "../services/communicationPreferenceRecoveryWorker.js";

async function main() {
  const uri = process.env.PREFERENCE_TEST_MONGO_URI;
  const jobId = process.argv[2];

  if (
    !uri ||
    !/^mongodb:\/\/127\.0\.0\.1:\d+\//.test(uri) ||
    !jobId ||
    !/^[a-f0-9]{24}$/i.test(jobId)
  ) {
    throw new Error("Invalid isolated test configuration.");
  }

  try {
    await mongoose.connect(uri, {
      dbName: "surelysend_preference_test",
    });

    await recoverCommunicationPreferences(jobId);

  } finally {
    await mongoose.disconnect();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

import mongoose, { Types } from "mongoose";
import assert from "node:assert/strict";
import { MongoMemoryReplSet } from "mongodb-memory-server";

import VoiceCampaign from "../src/models/VoiceCampaign.js";
import VoiceCampaignRun from "../src/models/VoiceCampaignRun.js";
import VoiceCampaignRunRecipient from "../src/models/VoiceCampaignRunRecipient.js";

import {
  claimVoiceRun,
  renewVoiceRunLease,
  assertVoiceRunOwnership,
} from "../src/services/voiceCampaignLeaseService.js";

import {
  recoverExpiredVoiceRuns,
} from "../src/services/voiceCampaignRecoveryService.js";

import {
  withVoiceRunTransaction,
} from "../src/services/voiceCampaignTransactionService.js";

let replica: MongoMemoryReplSet | undefined;
let passed = 0;

function pass(name: string) {
  passed++;
  console.log("PASS:", name);
}

async function main() {
  replica = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });

  await mongoose.connect(replica.getUri(), {
    dbName: "surelysend_voice_test",
  });

  assert.equal(
    mongoose.connection.name,
    "surelysend_voice_test"
  );

  await Promise.all([
    VoiceCampaign.init(),
    VoiceCampaignRun.init(),
    VoiceCampaignRunRecipient.init(),
  ]);

  const organization = new Types.ObjectId();
  const otherOrganization = new Types.ObjectId();
  const actor = new Types.ObjectId();
  const agent = new Types.ObjectId();

  const campaign = await VoiceCampaign.create({
    organization,
    voiceAgent: agent,
    name: "Automated Recovery Test",
    status: "running",
    executionMode: "dry_run",
    provider: "gemini",
    createdBy: actor,
    updatedBy: actor,
    startedAt: new Date(),
  });

  const run = await VoiceCampaignRun.create({
    organization,
    campaign: campaign._id,
    runNumber: 1,
    mode: "dry_run",
    status: "queued",
    totalRecipients: 3,
    triggeredBy: actor,
  });

  const recipients =
    await VoiceCampaignRunRecipient.insertMany(
      Array.from({ length: 3 }, (_, index) => ({
        organization,
        campaign: campaign._id,
        run: run._id,
        recipient: new Types.ObjectId(),
        contact: new Types.ObjectId(),
        name: "Test Contact " + index,
        phoneNumber: "91900000000" + index,
        mode: "dry_run",
        provider: "gemini",
        status: "pending",
        outcome: "pending",
      }))
    );

  const runId = run._id.toString();
  const orgId = organization.toString();

  // TEST 1: Organization isolation

  const unauthorized = await claimVoiceRun(
    runId,
    otherOrganization.toString()
  );

  assert.equal(unauthorized, null);
  pass("Organization isolation");

  // TEST 2: Concurrent worker claims

  const claims = await Promise.all(
    Array.from({ length: 10 }, () =>
      claimVoiceRun(runId, orgId)
    )
  );

  const successful = claims.filter(Boolean);

  assert.equal(successful.length, 1);

  const token = successful[0]!.executionToken;

  pass("Duplicate execution prevention");

  // TEST 3: Worker ownership

  await assertVoiceRunOwnership(runId, orgId, token);

  await assert.rejects(
    assertVoiceRunOwnership(
      runId,
      orgId,
      "invalid-token"
    )
  );

  pass("Execution token validation");

  // TEST 4: Heartbeat renewal

  assert.equal(
    await renewVoiceRunLease(runId, orgId, token),
    true
  );

  assert.equal(
    await renewVoiceRunLease(
      runId,
      orgId,
      "invalid-token"
    ),
    false
  );

  pass("Heartbeat and lease renewal");

  // TEST 5: Transaction rollback

  await assert.rejects(
    withVoiceRunTransaction(
      runId,
      orgId,
      token,
      async session => {
        await VoiceCampaignRunRecipient.updateOne(
          { _id: recipients[0]._id },
          { $set: { status: "simulated" } },
          { session }
        );

        throw new Error("Intentional rollback");
      }
    ),
    /Intentional rollback/
  );

  const rolledBack =
    await VoiceCampaignRunRecipient.findById(
      recipients[0]._id
    );

  assert.equal(rolledBack?.status, "pending");

  pass("Recipient transaction rollback");

  // Prepare interrupted execution

  await VoiceCampaignRunRecipient.updateOne(
    { _id: recipients[0]._id },
    {
      $set: {
        status: "simulated",
        outcome: "not-tested",
        completedAt: new Date(),
      },
    }
  );

  await VoiceCampaignRunRecipient.updateOne(
    { _id: recipients[1]._id },
    {
      $set: {
        status: "processing",
        executionToken: token,
        startedAt: new Date(),
      },
    }
  );

  // TEST 6: Healthy runs must not be recovered

  await recoverExpiredVoiceRuns();

  const healthy = await VoiceCampaignRun.findById(runId);

  assert.equal(healthy?.status, "running");
  assert.equal(healthy?.recoveryCount, 0);

  pass("Healthy worker protection");

  // Simulate an expired worker lease

  await VoiceCampaignRun.updateOne(
    { _id: run._id },
    {
      $set: {
        leaseExpiresAt: new Date(Date.now() - 60000),
      },
    }
  );

  // TEST 7: Concurrent recovery attempts

  await Promise.all([
    recoverExpiredVoiceRuns(),
    recoverExpiredVoiceRuns(),
  ]);

  const recovered =
    await VoiceCampaignRun.findById(runId);

  assert.equal(recovered?.status, "queued");
  assert.equal(recovered?.recoveryCount, 1);
  assert.equal(recovered?.runNumber, 1);

  pass("Expired lease recovery");
  pass("Duplicate recovery prevention");

  // TEST 9: Preserve completed recipient

  const preserved =
    await VoiceCampaignRunRecipient.findById(
      recipients[0]._id
    );

  assert.equal(preserved?.status, "simulated");

  pass("Completed recipient preservation");

  // TEST 10: Reset interrupted recipient

  const reset =
    await VoiceCampaignRunRecipient.findById(
      recipients[1]._id
    );

  assert.equal(reset?.status, "pending");
  assert.equal(reset?.executionToken, "");
  assert.equal(reset?.recoveryCount, 1);

  pass("Interrupted recipient reset");

  // TEST 11: Old worker must lose ownership

  await assert.rejects(
    assertVoiceRunOwnership(runId, orgId, token)
  );

  pass("Expired worker ownership revoked");

  // TEST 12: Recovered run can be claimed again

  const reclaimed = await claimVoiceRun(runId, orgId);

  assert.ok(reclaimed);
  assert.notEqual(reclaimed.executionToken, token);

  pass("Recovered run reclaimed");

  // TEST 13: Maximum recovery limit

  await VoiceCampaignRun.updateOne(
    { _id: run._id },
    {
      $set: {
        recoveryCount: 3,
        leaseExpiresAt: new Date(Date.now() - 60000),
      },
    }
  );

  await recoverExpiredVoiceRuns();

  const failedRun =
    await VoiceCampaignRun.findById(runId);

  const failedCampaign =
    await VoiceCampaign.findById(campaign._id);

  assert.equal(failedRun?.status, "failed");
  assert.equal(failedCampaign?.status, "failed");
  assert.equal(failedRun?.simulatedCount, 1);
  assert.equal(failedRun?.failedCount, 2);

  pass("Maximum recovery limit");
  pass("Atomic recovery failure finalization");

  // TEST 15: No duplicate records

  assert.equal(
    await VoiceCampaignRun.countDocuments({
      campaign: campaign._id,
    }),
    1
  );

  assert.equal(
    await VoiceCampaignRunRecipient.countDocuments({
      run: run._id,
    }),
    3
  );

  pass("No duplicate run or recipient records");

  console.log("\n==============================");
  console.log("ALL " + passed + " TESTS PASSED");
  console.log("==============================");
}

main()
  .catch(error => {
    console.error("TEST FAILED:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
    if (replica) await replica.stop();

    console.log("Isolated test database stopped.");
  });

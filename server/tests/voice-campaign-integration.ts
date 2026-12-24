import {
  controlVoiceCampaign,
} from "../src/services/voiceCampaignControlService.js";

import {
  assertVoiceRunOwnership,
} from "../src/services/voiceCampaignLeaseService.js";

import mongoose, { Types } from "mongoose";
import assert from "node:assert/strict";
import { MongoMemoryReplSet } from "mongodb-memory-server";

import { Organization } from "../src/models/Organization.js";
import { VoiceAgent } from "../src/models/VoiceAgent.js";
import Contact from "../src/models/Contact.js";
import VoiceCampaign from "../src/models/VoiceCampaign.js";
import VoiceCampaignRecipient from "../src/models/VoiceCampaignRecipient.js";
import VoiceCampaignRun from "../src/models/VoiceCampaignRun.js";
import VoiceCampaignRunRecipient from "../src/models/VoiceCampaignRunRecipient.js";

import {
  queueVoiceCampaignExecution,
} from "../src/services/voiceCampaignExecutionService.js";

import {
  processVoiceCampaignDryRun,
} from "../src/services/voiceCampaignDryRunService.js";

import {
  claimVoiceRun,
} from "../src/services/voiceCampaignLeaseService.js";

import {
  recoverExpiredVoiceRuns,
} from "../src/services/voiceCampaignRecoveryService.js";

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
    dbName: "surelysend_voice_integration_test",
  });

  assert.equal(
    mongoose.connection.name,
    "surelysend_voice_integration_test"
  );

  await Promise.all([
    Organization.init(),
    VoiceAgent.init(),
    Contact.init(),
    VoiceCampaign.init(),
    VoiceCampaignRecipient.init(),
    VoiceCampaignRun.init(),
    VoiceCampaignRunRecipient.init(),
  ]);

  const actor = new Types.ObjectId();

  const org = await Organization.create({
    name: "Integration Test Organization",
    slug: "integration-test",
    email: "test@example.com",
    status: "active",
  });

  const otherOrg = await Organization.create({
    name: "Other Organization",
    slug: "other-test",
    email: "other@example.com",
    status: "active",
  });

  const organization = org._id;

  const agent = await VoiceAgent.create({
    organization,
    name: "Integration Test Agent",
    language: "hi-en",
    purpose: "custom",
    openingMessage: "Hello",
    instructions: "Dry-run testing only.",
    isActive: true,
    createdBy: actor,
    updatedBy: actor,
  });

  const contacts = await Contact.insertMany(
    Array.from({ length: 3 }, (_, i) => ({
      organization,
      name: "Test Contact " + i,
      phoneNumber: "91900000000" + i,
      isActive: true,
    }))
  );

  async function createCampaign(
    name: string,
    withContacts = true
  ) {
    const campaign = await VoiceCampaign.create({
      organization,
      voiceAgent: agent._id,
      name,
      status: "draft",
      executionMode: "dry_run",
      provider: "gemini",
      createdBy: actor,
      updatedBy: actor,
    });

    if (withContacts) {
      await VoiceCampaignRecipient.insertMany(
        contacts.map(contact => ({
          organization,
          campaign: campaign._id,
          contact: contact._id,
          name: contact.name,
          phoneNumber: contact.phoneNumber,
          addedBy: actor,
        }))
      );
    }

    return campaign;
  }

  function start(
    campaignId: string,
    action: "start" | "retrigger" = "start",
    orgId = organization
  ) {
    return queueVoiceCampaignExecution({
      organization: orgId,
      campaignId,
      actorId: actor.toString(),
      action,
    });
  }

  // TEST 1: Empty campaign protection

  const empty = await createCampaign(
    "Empty Campaign",
    false
  );

  await assert.rejects(
    start(empty._id.toString()),
    /Add campaign recipients/
  );

  assert.equal(
    (await VoiceCampaign.findById(empty._id))?.status,
    "draft"
  );

  pass("Zero-contact campaign protection");

  // TEST 2: Organization isolation

  const campaign = await createCampaign(
    "Integration Campaign"
  );

  const campaignId = campaign._id.toString();

  await assert.rejects(
    start(campaignId, "start", otherOrg._id),
    /Campaign is unavailable/
  );

  pass("Cross-organization execution blocked");

  // TEST 3: Inactive agent protection

  await VoiceAgent.updateOne(
    { _id: agent._id },
    { $set: { isActive: false } }
  );

  await assert.rejects(
    start(campaignId),
    /Activate the selected voice agent/
  );

  await VoiceAgent.updateOne(
    { _id: agent._id },
    { $set: { isActive: true } }
  );

  pass("Inactive agent protection");

  // TEST 4: Transaction rollback during publishing

  const rollback = await createCampaign(
    "Publishing Rollback Test"
  );

  const originalCreate = VoiceCampaignRun.create;

  VoiceCampaignRun.create = (async () => {
    throw new Error("Intentional publishing failure");
  }) as typeof VoiceCampaignRun.create;

  try {
    await assert.rejects(
      start(rollback._id.toString()),
      /Unable to start voice campaign/
    );
  } finally {
    VoiceCampaignRun.create = originalCreate;
  }

  assert.equal(
    (await VoiceCampaign.findById(rollback._id))?.status,
    "draft"
  );

  assert.equal(
    await VoiceCampaignRun.countDocuments({
      campaign: rollback._id,
    }),
    0
  );

  assert.equal(
    await VoiceCampaignRunRecipient.countDocuments({
      campaign: rollback._id,
    }),
    0
  );

  pass("Atomic publishing rollback");

  // TEST 5: Concurrent campaign starts

  const results = await Promise.allSettled(
    Array.from({ length: 5 }, () =>
      start(campaignId)
    )
  );

  const successful = results.filter(
    result => result.status === "fulfilled"
  );

  assert.equal(successful.length, 1);

  const run = await VoiceCampaignRun.findOne({
    campaign: campaign._id,
  });

  assert.ok(run);

  assert.equal(
    await VoiceCampaignRun.countDocuments({
      campaign: campaign._id,
    }),
    1
  );

  pass("Concurrent campaign start protection");

  // TEST 6: Atomic snapshot publishing

  assert.equal(run.status, "queued");
  assert.equal(run.totalRecipients, 3);

  assert.equal(
    await VoiceCampaignRunRecipient.countDocuments({
      run: run._id,
    }),
    3
  );

  assert.equal(
    (await VoiceCampaign.findById(campaign._id))?.status,
    "running"
  );

  pass("Atomic run and recipient publishing");

  // TEST 7: Complete normal execution

  await processVoiceCampaignDryRun(
    run._id.toString(),
    organization.toString()
  );

  const completed = await VoiceCampaignRun.findById(
    run._id
  );

  assert.equal(completed?.status, "completed");
  assert.equal(completed?.simulatedCount, 3);
  assert.equal(completed?.failedCount, 0);

  assert.equal(
    (await VoiceCampaign.findById(campaign._id))?.status,
    "completed"
  );

  pass("End-to-end campaign execution");

  // TEST 8: Retrigger

  const retriggered = await start(
    campaignId,
    "retrigger"
  );

  assert.equal(retriggered.runNumber, 2);

  assert.equal(
    await VoiceCampaignRun.countDocuments({
      campaign: campaign._id,
    }),
    2
  );

  assert.equal(
    (await VoiceCampaignRun.findById(run._id))?.status,
    "completed"
  );

  pass("Retrigger preserves previous execution");

  // TEST 9: Simulate interrupted execution

  const secondRunId = retriggered.runId.toString();

  const claimed = await claimVoiceRun(
    secondRunId,
    organization.toString()
  );

  assert.ok(claimed);

  const snapshots =
    await VoiceCampaignRunRecipient.find({
      run: retriggered.runId,
    }).sort({ _id: 1 });

  assert.equal(snapshots.length, 3);

  const originalCompletion = new Date();

  await VoiceCampaignRunRecipient.updateOne(
    { _id: snapshots[0]._id },
    {
      $set: {
        status: "simulated",
        outcome: "not-tested",
        completedAt: originalCompletion,
      },
    }
  );

  await VoiceCampaignRunRecipient.updateOne(
    { _id: snapshots[1]._id },
    {
      $set: {
        status: "processing",
        workerId: claimed.workerId,
        executionToken: claimed.executionToken,
        startedAt: new Date(),
      },
    }
  );

  await VoiceCampaignRun.updateOne(
    { _id: retriggered.runId },
    {
      $set: {
        leaseExpiresAt: new Date(Date.now() - 60000),
      },
    }
  );

  await recoverExpiredVoiceRuns();

  const recovered = await VoiceCampaignRun.findById(
    retriggered.runId
  );

  assert.equal(recovered?.status, "queued");
  assert.equal(recovered?.recoveryCount, 1);

  pass("Interrupted execution recovered");

  // TEST 10: Complete recovered execution

  await processVoiceCampaignDryRun(
    secondRunId,
    organization.toString()
  );

  const finalRun = await VoiceCampaignRun.findById(
    retriggered.runId
  );

  assert.equal(finalRun?.status, "completed");
  assert.equal(finalRun?.simulatedCount, 3);
  assert.equal(finalRun?.failedCount, 0);
  assert.equal(finalRun?.recoveryCount, 1);

  pass("Recovered execution completed successfully");

  // TEST 11: Completed recipient preservation

  const preserved =
    await VoiceCampaignRunRecipient.findById(
      snapshots[0]._id
    );

  assert.equal(
    preserved?.completedAt?.getTime(),
    originalCompletion.getTime()
  );

  assert.equal(
    await VoiceCampaignRunRecipient.countDocuments({
      run: retriggered.runId,
    }),
    3
  );

  pass("Completed recipients preserved without duplicates");

  // TEST 12: No actual calls

  assert.equal(
    await VoiceCampaignRunRecipient.countDocuments({
      $or: [
        { attempts: { $gt: 0 } },
        { durationSeconds: { $gt: 0 } },
      ],
    }),
    0
  );

  pass("Dry-run execution counters remain zero");

  // TEST 13: Pause campaign

  const controlled = await createCampaign("Control Test");
  const controlledId = controlled._id.toString();
  const execution = await start(controlledId);

  const controlRunId = execution.runId.toString();

  const control = (
    action: "pause" | "resume" | "cancel",
    orgId = organization
  ) => controlVoiceCampaign({
    organization: orgId,
    campaignId: controlledId,
    actorId: actor.toString(),
    action,
  });

  const paused = await control("pause");

  assert.equal(paused.campaignStatus, "paused");
  assert.equal(paused.runStatus, "paused");

  assert.equal(
    (await VoiceCampaign.findById(controlled._id))?.status,
    "paused"
  );

  pass("Campaign paused successfully");

  // TEST 14: Paused runs cannot be claimed

  assert.equal(
    await claimVoiceRun(
      controlRunId,
      organization.toString()
    ),
    null
  );

  pass("Paused run protected from worker execution");

  // TEST 15: Cross-organization control blocked

  await assert.rejects(
    control("resume", otherOrg._id),
    /Campaign is unavailable/
  );

  pass("Cross-organization control blocked");

  // TEST 16: Resume preserves run identity

  const resumed = await control("resume");

  assert.equal(resumed.runStatus, "queued");
  assert.equal(resumed.runId.toString(), controlRunId);
  assert.equal(resumed.runNumber, 1);

  assert.equal(
    await VoiceCampaignRun.countDocuments({
      campaign: controlled._id,
    }),
    1
  );

  pass("Resume preserves existing run");

  // TEST 17: Pause revokes active worker ownership

  const owner = await claimVoiceRun(
    controlRunId,
    organization.toString()
  );

  assert.ok(owner);

  const controlRecipients =
    await VoiceCampaignRunRecipient.find({
      run: execution.runId,
    }).sort({ _id: 1 });

  const preservedAt = new Date();

  await VoiceCampaignRunRecipient.updateOne(
    { _id: controlRecipients[0]._id },
    {
      $set: {
        status: "simulated",
        outcome: "not-tested",
        completedAt: preservedAt,
      },
    }
  );

  await VoiceCampaignRunRecipient.updateOne(
    { _id: controlRecipients[1]._id },
    {
      $set: {
        status: "processing",
        workerId: owner.workerId,
        executionToken: owner.executionToken,
        startedAt: new Date(),
      },
    }
  );

  await control("pause");

  await assert.rejects(
    assertVoiceRunOwnership(
      controlRunId,
      organization.toString(),
      owner.executionToken
    )
  );

  pass("Pause revokes previous worker ownership");

  // TEST 18: Interrupted recipient reset

  const resetRecipient =
    await VoiceCampaignRunRecipient.findById(
      controlRecipients[1]._id
    );

  assert.equal(resetRecipient?.status, "pending");
  assert.equal(resetRecipient?.executionToken, "");

  pass("Paused processing recipient reset safely");

  // TEST 19: Completed recipient preserved

  const preservedRecipient =
    await VoiceCampaignRunRecipient.findById(
      controlRecipients[0]._id
    );

  assert.equal(preservedRecipient?.status, "simulated");

  assert.equal(
    preservedRecipient?.completedAt?.getTime(),
    preservedAt.getTime()
  );

  pass("Pause preserves completed recipient results");

  // TEST 20: Invalid state transition blocked

  await assert.rejects(
    control("pause"),
    /Campaign is unavailable/
  );

  pass("Duplicate pause rejected");

  // TEST 21: Cancel unfinished recipients

  const cancelled = await control("cancel");

  assert.equal(cancelled.campaignStatus, "cancelled");
  assert.equal(cancelled.runStatus, "cancelled");
  assert.equal(cancelled.cancelledCount, 2);
  assert.equal(cancelled.simulatedCount, 1);

  assert.equal(
    await VoiceCampaignRunRecipient.countDocuments({
      run: execution.runId,
      status: "cancelled",
    }),
    2
  );

  pass("Cancellation preserves completed results");

  // TEST 22: Cancelled campaign cannot resume

  await assert.rejects(
    control("resume"),
    /Campaign is unavailable/
  );

  assert.equal(
    await claimVoiceRun(
      controlRunId,
      organization.toString()
    ),
    null
  );

  pass("Cancelled campaign cannot restart accidentally");

  // TEST 23: Cancelled run counters

  const cancelledRun =
    await VoiceCampaignRun.findById(execution.runId);

  assert.equal(cancelledRun?.status, "cancelled");
  assert.equal(cancelledRun?.cancelledCount, 2);
  assert.equal(cancelledRun?.simulatedCount, 1);
  assert.equal(cancelledRun?.pauseCount, 2);
  assert.ok(cancelledRun?.completedAt);

  pass("Cancellation reporting counters verified");

  // TEST 24: Resume and finish remaining recipients

  const resumeTest = await createCampaign(
    "Resume Completion Test"
  );

  const resumeExecution = await start(
    resumeTest._id.toString()
  );

  for (const action of ["pause", "resume"] as const) {
    await controlVoiceCampaign({
      organization,
      campaignId: resumeTest._id.toString(),
      actorId: actor.toString(),
      action,
    });
  }

  await processVoiceCampaignDryRun(
    resumeExecution.runId.toString(),
    organization.toString()
  );

  const finishedResume =
    await VoiceCampaignRun.findById(
      resumeExecution.runId
    );

  assert.equal(finishedResume?.status, "completed");
  assert.equal(finishedResume?.simulatedCount, 3);

  pass("Resumed campaign completes successfully");

  console.log("\n==============================");
  console.log("ALL " + passed + " INTEGRATION TESTS PASSED");
  console.log("==============================");
}

main()
  .catch(error => {
    console.error("INTEGRATION TEST FAILED:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
    if (replica) await replica.stop();

    console.log("Isolated test database stopped.");
  });

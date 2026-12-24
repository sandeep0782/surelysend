import mongoose, { Types } from "mongoose";
import assert from "node:assert/strict";
import { MongoMemoryReplSet } from "mongodb-memory-server";

import { Organization } from "../src/models/Organization.js";
import { VoiceAgent } from "../src/models/VoiceAgent.js";
import VoiceConversation from "../src/models/VoiceConversation.js";
import VoiceCall from "../src/models/VoiceCall.js";
import VoiceCallEvent from "../src/models/VoiceCallEvent.js";

import {
  createMockVoiceCall,
  synchronizeMockVoiceCall,
} from "../src/services/telephony/voiceCallLifecycleService.js";

import {
  processMockCallEvent,
} from "../src/services/telephony/voiceCallEventService.js";

import {
  getTelephonyProvider,
} from "../src/services/telephony/telephonyRegistry.js";

import {
  type TelephonyStatusEvent,
} from "../src/services/telephony/telephonyTypes.js";

let replica: MongoMemoryReplSet | undefined;
let passed = 0;

function pass(name: string) {
  passed++;
  console.log("PASS:", name);
}

async function main() {
  process.env.VOICE_TELEPHONY_ENABLED = "true";
  process.env.VOICE_TELEPHONY_PROVIDER = "mock";
  process.env.VOICE_TELEPHONY_LIVE_ENABLED = "false";

  replica = await MongoMemoryReplSet.create({
    replSet: {
      count: 1,
      storageEngine: "wiredTiger",
    },
  });

  await mongoose.connect(replica.getUri(), {
    dbName: "surelysend_telephony_test",
  });

  assert.equal(
    mongoose.connection.name,
    "surelysend_telephony_test"
  );

  await Promise.all([
    Organization.init(),
    VoiceAgent.init(),
    VoiceConversation.init(),
    VoiceCall.init(),
    VoiceCallEvent.init(),
  ]);

  const actor = new Types.ObjectId();

  const org = await Organization.create({
    name: "Telephony Test",
    slug: "telephony-test",
    email: "test@example.com",
    status: "active",
  });

  const otherOrg = await Organization.create({
    name: "Other Organization",
    slug: "other-telephony-test",
    email: "other@example.com",
    status: "active",
  });

  const agent = await VoiceAgent.create({
    organization: org._id,
    name: "Mock Test Agent",
    language: "hi-en",
    purpose: "custom",
    openingMessage: "Hello",
    instructions: "Simulation only.",
    isActive: true,
    createdBy: actor,
    updatedBy: actor,
  });

  const conversation = await VoiceConversation.create({
    organization: org._id,
    voiceAgent: agent._id,
    provider: "gemini",
    channel: "phone",
    direction: "outbound",
    status: "initiated",
    createdBy: actor,
  });

  const organizationId = org._id.toString();

  const input = {
    organizationId,
    voiceAgentId: agent._id.toString(),
    conversationId: conversation._id.toString(),
    actorId: actor.toString(),
    to: "+12025550100",
    idempotencyKey: "test-call-1",
    maxDurationSeconds: 180,
  };

  // TEST 1: Mock call creation

  const call = await createMockVoiceCall(input);

  assert.ok(call);
  assert.equal(call.status, "initiated");
  assert.equal(call.telephonyProvider, "mock");
  assert.equal(call.simulated, true);
  assert.ok(call.providerCallId);

  pass("Mock call created successfully");

  // TEST 2: Persistent storage

  const stored = await VoiceCall.findById(call._id);

  assert.ok(stored);
  assert.equal(
    stored.organization.toString(),
    organizationId
  );

  pass("Persistent call storage verified");

  // TEST 3: Duplicate prevention

  const duplicate = await createMockVoiceCall(input);

  assert.equal(
    duplicate?._id.toString(),
    call._id.toString()
  );

  pass("Duplicate call request prevented");

  // TEST 4: Concurrent call creation

  const concurrentInput = {
    ...input,
    idempotencyKey: "concurrent-call",
  };

  const concurrent = await Promise.all(
    Array.from(
      { length: 5 },
      () => createMockVoiceCall(concurrentInput)
    )
  );

  assert.ok(concurrent.every(Boolean));

  assert.equal(
    new Set(
      concurrent.map(item => item?._id.toString())
    ).size,
    1
  );

  assert.equal(
    await VoiceCall.countDocuments({
      organization: org._id,
      idempotencyKey: "concurrent-call",
    }),
    1
  );

  pass("Concurrent call creation protected");

  // TEST 5: Cross-organization protection

  await assert.rejects(
    createMockVoiceCall({
      ...input,
      organizationId: otherOrg._id.toString(),
    })
  );

  await assert.rejects(
    synchronizeMockVoiceCall(
      otherOrg._id.toString(),
      call._id.toString()
    )
  );

  pass("Cross-organization access blocked");

  // TEST 6: Conflicting idempotency key

  await assert.rejects(
    createMockVoiceCall({
      ...input,
      to: "+12025550101",
    }),
    /Idempotency key conflicts/
  );

  pass("Conflicting idempotency key rejected");

  // TEST 7: Call status event

  const event: TelephonyStatusEvent = {
    provider: "mock",
    eventId: "test-ringing-event",
    providerCallId: call.providerCallId,
    status: "ringing",
    occurredAt: new Date(),
    durationSeconds: 0,
    simulated: true,
  };

  const applied = await processMockCallEvent(
    organizationId,
    event
  );

  assert.equal(applied?.applied, true);

  assert.equal(
    (await VoiceCall.findById(call._id))?.status,
    "ringing"
  );

  pass("Call status event applied");

  // TEST 8: Duplicate event

  const duplicateEvent = await processMockCallEvent(
    organizationId,
    event
  );

  assert.equal(duplicateEvent?.duplicate, true);

  assert.equal(
    await VoiceCallEvent.countDocuments({
      organization: org._id,
      eventId: event.eventId,
    }),
    1
  );

  pass("Duplicate event prevented");

  // TEST 9: Conflicting event

  await assert.rejects(
    processMockCallEvent(organizationId, {
      ...event,
      status: "completed",
    }),
    /Conflicting event identifier/
  );

  pass("Conflicting event identifier rejected");

  // TEST 10: Outdated event

  const outdated = await processMockCallEvent(
    organizationId,
    {
      ...event,
      eventId: "outdated-event",
      status: "completed",
      occurredAt: new Date(
        event.occurredAt.getTime() - 1000
      ),
    }
  );

  assert.equal(outdated?.applied, false);

  assert.equal(
    (await VoiceCall.findById(call._id))?.status,
    "ringing"
  );

  pass("Outdated event ignored");

  // TEST 11: Terminal status protection

  await processMockCallEvent(organizationId, {
    ...event,
    eventId: "completed-event",
    status: "completed",
    occurredAt: new Date(),
    durationSeconds: 15,
  });

  const late = await processMockCallEvent(
    organizationId,
    {
      ...event,
      eventId: "late-event",
      status: "in-progress",
      occurredAt: new Date(),
    }
  );

  assert.equal(late?.applied, false);

  assert.equal(
    (await VoiceCall.findById(call._id))?.status,
    "completed"
  );

  pass("Terminal call status protected");

  // TEST 12: Call cancellation

  const cancelCall = await createMockVoiceCall({
    ...input,
    idempotencyKey: "cancel-call",
  });

  assert.ok(cancelCall);

  const cancelled = await synchronizeMockVoiceCall(
    organizationId,
    cancelCall._id.toString(),
    true
  );

  assert.equal(cancelled?.status, "cancelled");

  pass("Mock call cancelled successfully");

  // TEST 13: Recovery without in-memory provider state

  const recoveryCall = await VoiceCall.create({
    organization: org._id,
    voiceAgent: agent._id,
    conversation: conversation._id,
    telephonyProvider: "mock",
    aiProvider: "gemini",
    providerCallId: "mock_recovery_test",
    idempotencyKey: "recovery-call",
    direction: "outbound",
    toNumber: input.to,
    status: "initiated",
    simulated: true,
    initiatedAt: new Date(Date.now() - 25000),
    lastEventAt: new Date(Date.now() - 25000),
    createdBy: actor,
  });

  const recovered = await synchronizeMockVoiceCall(
    organizationId,
    recoveryCall._id.toString()
  );

  assert.equal(recovered?.status, "completed");
  assert.equal(recovered?.durationSeconds, 15);

  pass("Mock call recovered from persistent state");

  // TEST 14: Zero billing

  assert.equal(
    await VoiceCall.countDocuments({
      organization: org._id,
      billableSeconds: { $gt: 0 },
    }),
    0
  );

  pass("Mock billing remains zero");

  // TEST 15: Unconfigured live provider

  assert.throws(
    () => getTelephonyProvider("twilio")
  );

  await assert.rejects(
    processMockCallEvent(organizationId, {
      ...event,
      provider: "twilio",
      simulated: false,
    })
  );

  pass("Unconfigured live provider and events blocked");

  // TEST 16: Disabled telephony

  process.env.VOICE_TELEPHONY_ENABLED = "false";

  assert.throws(
    () => getTelephonyProvider("mock"),
    /Voice telephony is disabled/
  );

  pass("Telephony disable switch verified");

  console.log("\n==============================");
  console.log(`ALL ${passed} TELEPHONY TESTS PASSED`);
  console.log("==============================");
}

main()
  .catch(error => {
    console.error("TEST FAILED:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
    await replica?.stop();
    console.log("Isolated test database stopped.");
  });

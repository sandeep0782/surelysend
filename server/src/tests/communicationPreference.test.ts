
import {
  activeContactPermissionFilter,
} from "../services/contactPermissionEvidence.js";


import express from "express";
import { once } from "node:events";
import { createHmac } from "node:crypto";

import WhatsAppWebhookEvent from "../models/WhatsAppWebhookEvent.js";
import whatsAppWebhookRoutes from "../routes/whatsAppWebhookRoutes.js";
import emailUnsubscribeRoutes from "../routes/emailUnsubscribeRoutes.js";

import {
  processStoredEvent,
} from "../controllers/whatsAppWebhookController.js";

import {
  syncWhatsAppDeliveryStatus,
} from "../services/whatsAppStatusService.js";

import {
  suppressWhatsAppNumber,
} from "../controllers/whatsAppSuppressionController.js";

import {
  createEmailUnsubscribeUrl,
} from "../services/emailUnsubscribeService.js";

import {
  EmailCampaignRunRecipient,
} from "../models/EmailCampaignModels.js";


import {
  isEmailRecipientEligible,
} from "../services/emailRecipientEligibilityService.js";

import {
  runDryEmailCampaign,
} from "../services/emailCampaignExecutionService.js";

import {
  queueLiveEmailCampaign,
} from "../services/emailLiveCampaignService.js";

import {
  finalizeIfFinished,
} from "../services/emailLiveCampaignWorker.js";

import {
  EmailCampaign,
  EmailCampaignRecipient,
  EmailCampaignRun,
} from "../models/EmailCampaignModels.js";

import {
  validatePlivoCampaignContacts,
  authorizePlivoCampaignContact,
} from "../services/telephony/plivoCampaignAuthorization.js";


import WhatsAppMessage from "../models/WhatsAppMessage.js";

import {
  processCampaignRun,
} from "../services/campaignSendingService.js";

import {
  inspectCampaignRunRecovery,
  canSafelyResumeCampaignRun,
} from "../services/campaignRecoveryService.js";


import Campaign from "../models/Campaign.js";
import CampaignRun from "../models/CampaignRun.js";
import CampaignRecipient from "../models/CampaignRecipient.js";
import CampaignRunRecipient from "../models/CampaignRunRecipient.js";
import WhatsAppAccount from "../models/WhatsAppAccount.js";
import { triggerCampaign } from "../controllers/campaignTriggerController.js";
import { updateContact, createContact as createContactController } from "../controllers/contactController.js";
import type { Request, Response } from "express";
import { importContacts } from "../controllers/contactImportController.js";
import { checkContactEligibility } from "../services/contactEligibilityService.js";

import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";

import Contact from "../models/Contact.js";
import { Organization } from "../models/Organization.js";

import {
  CommunicationPreferenceEvent,
} from "../models/CommunicationPreferenceEvent.js";

import {
  processCommunicationOptOutReply,
  isCommunicationSuppressed,
} from "../services/communicationPreferenceService.js";

import {
  enqueueCommunicationPreference,
} from "../services/communicationPreferenceQueueService.js";

import {
  recoverCommunicationPreferences,
} from "../services/communicationPreferenceRecoveryWorker.js";

import {
  CommunicationPreferenceJob,
} from "../models/CommunicationPreferenceJob.js";

let passed = 0;

async function test(
  name: string,
  fn: () => Promise<void>
) {
  await fn();
  passed++;
  console.log("PASS:", name);
}

async function main() {
  const replica = await MongoMemoryReplSet.create({
    replSet: { count: 1 },
  });

  try {
    await mongoose.connect(replica.getUri(), {
      dbName: "surelysend_preference_test",
    });

    await Promise.all(
      Object.values(mongoose.models).map(
        model => model.init()
      )
    );

    console.log("Isolated MongoDB replica set connected.");

    const org = await Organization.create({
      name: "Preference Test Organization",
      slug: "preference-test",
      email: "test@example.com",
      status: "active",
    });

    const otherOrg = await Organization.create({
      name: "Other Test Organization",
      slug: "other-preference-test",
      email: "other@example.com",
      status: "active",
    });

    let sequence = 0;

    async function createContact() {
      sequence++;

      return Contact.create({
        organization: org._id,
        phoneNumber:
          "91900000" + String(sequence).padStart(4, "0"),
        name: "Synthetic Test Contact",
        email: `contact${sequence}@example.com`,
        isActive: true,

        subscriptionEnabled: true,
        optedIn: true,
        consentStatus: "opted_in",
        optInSource: "synthetic_test_fixture",
        optedInAt: new Date(),

        emailOptedIn: true,

        voiceConsentStatus: "opted_in",
        voiceConsentSource: "synthetic_test_fixture",
        voiceConsentAt: new Date(),
      });
    }

    type Channel = "whatsapp" | "email" | "voice";

    async function suppressed(
      contact: Awaited<ReturnType<typeof createContact>>,
      channel: Channel
    ) {
      return isCommunicationSuppressed(
        org._id,
        channel,
        channel === "email"
          ? contact.email!
          : contact.phoneNumber
      );
    }

    for (const channel of [
      "whatsapp", "email", "voice"
    ] as const) {
      await test(
        channel + " unsubscribe and channel isolation",
        async () => {
          const contact = await createContact();

          await processCommunicationOptOutReply({
            organizationId: String(org._id),
            channel,
            address: channel === "email"
              ? contact.email!
              : contact.phoneNumber,
            messageId: "stop-" + channel,
            reply: "STOP",
          });

          for (const target of [
            "whatsapp", "email", "voice"
          ] as const) {
            assert.equal(
              await suppressed(contact, target),
              target === channel
            );
          }

          const saved = await Contact.findById(contact._id);

          assert.equal(saved?.optedIn, true);

          assert.equal(
            saved?.emailOptedIn,
            channel !== "email"
          );

          assert.equal(
            saved?.voiceConsentStatus,
            "opted_in"
          );
        }
      );
    }

    await test("STOP ALL suppresses all channels", async () => {
      const contact = await createContact();

      await processCommunicationOptOutReply({
        organizationId: String(org._id),
        channel: "voice",
        address: contact.phoneNumber,
        messageId: "stop-all",
        reply: "STOP ALL",
      });

      for (const channel of [
        "whatsapp", "email", "voice"
      ] as const) {
        assert.equal(
          await suppressed(contact, channel),
          true
        );
      }
    });

    await test("Duplicate inbound event protection", async () => {
      const contact = await createContact();

      const input = {
        organizationId: String(org._id),
        channel: "voice" as const,
        address: contact.phoneNumber,
        messageId: "duplicate-test",
        reply: "STOP",
      };

      await processCommunicationOptOutReply(input);

      const second =
        await processCommunicationOptOutReply(input);

      assert.equal(second.action, "duplicate");

      assert.equal(
        await CommunicationPreferenceEvent.countDocuments({
          organization: org._id,
          messageId: input.messageId,
        }),
        1
      );
    });

    await test("Normal reply leaves permissions unchanged", async () => {
      const contact = await createContact();

      const result = await processCommunicationOptOutReply({
        organizationId: String(org._id),
        channel: "voice",
        address: contact.phoneNumber,
        messageId: "normal-reply",
        reply: "Thank you",
      });

      assert.equal(result.action, "none");

      for (const channel of [
        "whatsapp", "email", "voice"
      ] as const) {
        assert.equal(
          await suppressed(contact, channel),
          false
        );
      }
    });

    await test("Ambiguous reply requires review", async () => {
      const contact = await createContact();

      const result = await processCommunicationOptOutReply({
        organizationId: String(org._id),
        channel: "voice",
        address: contact.phoneNumber,
        messageId: "ambiguous-reply",
        reply: "I am not interested in red sarees",
      });

      assert.equal(result.action, "review");
      assert.equal(await suppressed(contact, "voice"), false);
    });

    await test("Organization isolation", async () => {
      const contact = await createContact();

      await processCommunicationOptOutReply({
        organizationId: String(org._id),
        channel: "voice",
        address: contact.phoneNumber,
        messageId: "organization-isolation",
        reply: "STOP",
      });

      assert.equal(
        await isCommunicationSuppressed(
          otherOrg._id,
          "voice",
          contact.phoneNumber
        ),
        false
      );
    });

    await test("Persistent recovery queue processing", async () => {
      const contact = await createContact();

      const input = {
        organizationId: String(org._id),
        channel: "voice" as const,
        address: contact.phoneNumber,
        messageId: "recovery-test",
        reply: "STOP",
      };

      await enqueueCommunicationPreference(input);
      await enqueueCommunicationPreference(input);

      assert.equal(
        await CommunicationPreferenceJob.countDocuments({
          organization: org._id,
          messageId: input.messageId,
        }),
        1
      );

      await recoverCommunicationPreferences();

      const job = await CommunicationPreferenceJob.findOne({
        organization: org._id,
        messageId: input.messageId,
      }).lean();

      assert.equal(job?.status, "completed");
      assert.equal(job?.reply, undefined);
      assert.equal(await suppressed(contact, "voice"), true);
    });


    await test("Temporary processing failure and retry", async () => {
      const contact = await createContact();
      const missingOrg = new mongoose.Types.ObjectId();

      const input = {
        organizationId: String(missingOrg),
        channel: "voice" as const,
        address: contact.phoneNumber,
        messageId: "temporary-failure-test",
        reply: "STOP",
      };

      await enqueueCommunicationPreference(input);
      await recoverCommunicationPreferences();

      const failed = await CommunicationPreferenceJob.findOne({
        organization: missingOrg,
        messageId: input.messageId,
      }).lean();

      assert.equal(failed?.status, "failed");
      assert.equal(failed?.attempts, 1);
      assert.ok(failed?.nextAttemptAt);
      assert.ok(
        new Date(failed!.nextAttemptAt).getTime() > Date.now()
      );

      await recoverCommunicationPreferences();

      const waiting = await CommunicationPreferenceJob.findById(
        failed!._id
      ).lean();

      assert.equal(waiting?.attempts, 1);

      await Organization.create({
        _id: missingOrg,
        name: "Recovered Test Organization",
        slug: "recovered-test-organization",
        email: "recovered@example.com",
        status: "active",
      });

      await CommunicationPreferenceJob.updateOne(
        { _id: failed!._id },
        { $set: { nextAttemptAt: new Date(0) } }
      );

      await recoverCommunicationPreferences();

      const recovered = await CommunicationPreferenceJob.findById(
        failed!._id
      ).lean();

      assert.equal(recovered?.status, "completed");
      assert.equal(recovered?.attempts, 2);

      assert.equal(
        await isCommunicationSuppressed(
          missingOrg,
          "voice",
          contact.phoneNumber
        ),
        true
      );
    });

    await test("Abandoned processing lock recovery", async () => {
      const contact = await createContact();

      const input = {
        organizationId: String(org._id),
        channel: "voice" as const,
        address: contact.phoneNumber,
        messageId: "stale-lock-test",
        reply: "STOP",
      };

      await enqueueCommunicationPreference(input);

      const filter = {
        organization: org._id,
        messageId: input.messageId,
      };

      await CommunicationPreferenceJob.updateOne(
        filter,
        {
          $set: {
            status: "processing",
            attempts: 1,
            lockedAt: new Date(Date.now() - 600000),
            lockToken: "abandoned-test-lock",
          },
        }
      );

      await recoverCommunicationPreferences();

      const job = await CommunicationPreferenceJob.findOne(
        filter
      ).lean();

      assert.equal(job?.status, "completed");
      assert.equal(job?.attempts, 2);
      assert.equal(job?.lockToken, "");
      assert.equal(await suppressed(contact, "voice"), true);
    });

    await test("Active processing lock is respected", async () => {
      const contact = await createContact();

      const input = {
        organizationId: String(org._id),
        channel: "voice" as const,
        address: contact.phoneNumber,
        messageId: "active-lock-test",
        reply: "STOP",
      };

      await enqueueCommunicationPreference(input);

      const filter = {
        organization: org._id,
        messageId: input.messageId,
      };

      await CommunicationPreferenceJob.updateOne(
        filter,
        {
          $set: {
            status: "processing",
            attempts: 1,
            lockedAt: new Date(),
            lockToken: "active-test-lock",
          },
        }
      );

      await recoverCommunicationPreferences();

      const job = await CommunicationPreferenceJob.findOne(
        filter
      ).lean();

      assert.equal(job?.status, "processing");
      assert.equal(job?.attempts, 1);
      assert.equal(job?.lockToken, "active-test-lock");
    });

    await test("Exhausted job moves to manual review", async () => {
      const contact = await createContact();

      const input = {
        organizationId: String(org._id),
        channel: "voice" as const,
        address: contact.phoneNumber,
        messageId: "exhausted-job-test",
        reply: "STOP",
      };

      await enqueueCommunicationPreference(input);

      const filter = {
        organization: org._id,
        messageId: input.messageId,
      };

      await CommunicationPreferenceJob.updateOne(
        filter,
        {
          $set: {
            status: "processing",
            attempts: 10,
            lockedAt: new Date(Date.now() - 600000),
            lockToken: "exhausted-test-lock",
          },
        }
      );

      await recoverCommunicationPreferences();

      const job = await CommunicationPreferenceJob.findOne(
        filter
      ).lean();

      assert.equal(job?.status, "review");
      assert.equal(job?.attempts, 10);
      assert.equal(job?.lockToken, "");
      assert.equal(job?.reply, "STOP");
    });


    await test("Pending campaign recipient cancellation", async () => {
      const contact = await createContact();
      const db = mongoose.connection.db!;

      const recipients = db.collection("campaignrecipients");
      const runRecipients = db.collection("campaignrunrecipients");

      const statuses = [
        "pending", "queued", "sent", "delivered", "read"
      ];

      const fixtures = [];

      for (const status of statuses) {
        const campaign = new mongoose.Types.ObjectId();
        const campaignRun = new mongoose.Types.ObjectId();

        const recipient = new mongoose.Types.ObjectId();
        const runRecipient = new mongoose.Types.ObjectId();

        await recipients.insertOne({
          _id: recipient,
          organization: org._id,
          campaign,
          phoneNumber: contact.phoneNumber,
          name: contact.name,
          status,
          createdAt: new Date(),
          updatedAt: new Date(),
        });

        await runRecipients.insertOne({
          _id: runRecipient,
          organization: org._id,
          campaign,
          campaignRun,
          recipient,
          phoneNumber: contact.phoneNumber,
          name: contact.name,
          status,
          createdAt: new Date(),
          updatedAt: new Date(),
        });

        fixtures.push({
          recipient,
          runRecipient,
          status,
        });
      }

      await processCommunicationOptOutReply({
        organizationId: String(org._id),
        channel: "whatsapp",
        address: contact.phoneNumber,
        messageId: "campaign-cancellation-test",
        reply: "STOP",
      });

      for (const fixture of fixtures) {
        const expected = ["pending", "queued"].includes(
          fixture.status
        ) ? "skipped" : fixture.status;

        const recipient = await recipients.findOne({
          _id: fixture.recipient,
        });

        const runRecipient = await runRecipients.findOne({
          _id: fixture.runRecipient,
        });

        assert.equal(recipient?.status, expected);
        assert.equal(runRecipient?.status, expected);

        if (expected === "skipped") {
          assert.equal(
            recipient?.failureReason,
            "RECIPIENT_OPTED_OUT"
          );

          assert.equal(
            runRecipient?.failureReason,
            "RECIPIENT_OPTED_OUT"
          );
        }
      }

      assert.equal(
        await suppressed(contact, "whatsapp"),
        true
      );
    });


    async function importTestCsv(
      organizationId: string,
      csv: string
    ) {
      let statusCode = 200;
      let response: any;

      const req = {
        authUser: {
          id: String(new mongoose.Types.ObjectId()),
          role: "organization-admin",
          organizationId,
        },
        body: {},
        file: {
          originalname: "synthetic-contacts.csv",
          buffer: Buffer.from(csv, "utf8"),
        },
      } as unknown as Request;

      const res = {
        status(code: number) {
          statusCode = code;
          return this;
        },
        json(value: unknown) {
          response = value;
          return this;
        },
      } as unknown as Response;

      await importContacts(req, res);

      assert.equal(
        statusCode,
        200,
        JSON.stringify(response)
      );

      assert.equal(response?.success, true);

      return response;
    }

    await test("Contact reimport preserves suppression", async () => {
      const contact = await createContact();

      await processCommunicationOptOutReply({
        organizationId: String(org._id),
        channel: "whatsapp",
        address: contact.phoneNumber,
        messageId: "reimport-suppression-test",
        reply: "STOP",
      });

      const csv = [
        "phoneNumber,name,email",
        `${contact.phoneNumber},Reimported Contact,${contact.email}`,
      ].join("\n");

      const result = await importTestCsv(
        String(org._id),
        csv
      );

      assert.equal(result.inserted, 0);
      assert.equal(result.duplicates, 1);

      assert.equal(
        await suppressed(contact, "whatsapp"),
        true
      );

      const eligibility = await checkContactEligibility(
        String(org._id),
        contact.phoneNumber
      );

      assert.equal(eligibility.eligible, false);
      assert.equal(
        eligibility.reason,
        "RECIPIENT_OPTED_OUT"
      );

      assert.equal(
        await Contact.countDocuments({
          organization: org._id,
          phoneNumber: contact.phoneNumber,
        }),
        1
      );
    });

    await test("Deleted contact reimport retains suppression", async () => {
      const contact = await createContact();

      await processCommunicationOptOutReply({
        organizationId: String(org._id),
        channel: "whatsapp",
        address: contact.phoneNumber,
        messageId: "deleted-contact-reimport",
        reply: "STOP",
      });

      await Contact.deleteOne({ _id: contact._id });

      await importTestCsv(
        String(org._id),
        [
          "phoneNumber,name,email",
          `${contact.phoneNumber},Restored Contact,${contact.email}`,
        ].join("\n")
      );

      const restored = await Contact.findOne({
        organization: org._id,
        phoneNumber: contact.phoneNumber,
      });

      assert.ok(restored);

      const eligibility = await checkContactEligibility(
        String(org._id),
        contact.phoneNumber
      );

      assert.equal(eligibility.eligible, false);
      assert.equal(
        eligibility.reason,
        "RECIPIENT_OPTED_OUT"
      );
    });

    await test("New import does not grant unsupported permission", async () => {
      const phoneNumber = "919000009999";

      await importTestCsv(
        String(org._id),
        [
          "phoneNumber,name,email",
          `${phoneNumber},New Contact,new@example.com`,
        ].join("\n")
      );

      const eligibility = await checkContactEligibility(
        String(org._id),
        phoneNumber
      );

      assert.equal(eligibility.eligible, false);
      assert.equal(
        eligibility.reason,
        "CONSENT_NOT_ESTABLISHED"
      );
    });

    await test("Reimport preserves email and voice suppression", async () => {
      const contact = await createContact();

      for (const channel of ["email", "voice"] as const) {
        await processCommunicationOptOutReply({
          organizationId: String(org._id),
          channel,
          address: channel === "email"
            ? contact.email!
            : contact.phoneNumber,
          messageId: "reimport-" + channel,
          reply: "STOP",
        });
      }

      await importTestCsv(
        String(org._id),
        [
          "phoneNumber,name,email",
          `${contact.phoneNumber},Existing Contact,${contact.email}`,
        ].join("\n")
      );

      assert.equal(await suppressed(contact, "email"), true);
      assert.equal(await suppressed(contact, "voice"), true);
      assert.equal(await suppressed(contact, "whatsapp"), false);

      const saved = await Contact.findById(contact._id);

      assert.equal(saved?.emailOptedIn, false);
    });


    await test("Concurrent preference submission", async () => {
      const contact = await createContact();

      const input = {
        organizationId: String(org._id),
        channel: "voice" as const,
        address: contact.phoneNumber,
        messageId: "concurrent-submission",
        reply: "STOP",
      };

      const results = await Promise.all(
        Array.from(
          { length: 20 },
          () => enqueueCommunicationPreference(input)
        )
      );

      assert.ok(results.every(result => result.queued));

      const jobIds = new Set(
        results.map(result => result.jobId)
      );

      assert.equal(jobIds.size, 1);
      assert.ok(results[0].jobId);

      assert.equal(
        await CommunicationPreferenceJob.countDocuments({
          organization: org._id,
          channel: "voice",
          address: contact.phoneNumber,
          messageId: input.messageId,
        }),
        1
      );

      await recoverCommunicationPreferences(
        results[0].jobId
      );

      assert.equal(
        await suppressed(contact, "voice"),
        true
      );
    });

    await test("Concurrent targeted worker claims", async () => {
      const contact = await createContact();

      const queued = await enqueueCommunicationPreference({
        organizationId: String(org._id),
        channel: "voice",
        address: contact.phoneNumber,
        messageId: "concurrent-worker-claims",
        reply: "STOP",
      });

      assert.ok(queued.jobId);

      await Promise.all(
        Array.from(
          { length: 20 },
          () => recoverCommunicationPreferences(
            queued.jobId
          )
        )
      );

      const job = await CommunicationPreferenceJob
        .findById(queued.jobId).lean();

      assert.equal(job?.status, "completed");
      assert.equal(job?.attempts, 1);
      assert.equal(job?.lockToken, "");

      assert.equal(
        await CommunicationPreferenceEvent.countDocuments({
          organization: org._id,
          channel: "voice",
          messageId: "concurrent-worker-claims",
        }),
        1
      );

      assert.equal(
        await suppressed(contact, "voice"),
        true
      );
    });

    await test("Completed preference job resubmission", async () => {
      const contact = await createContact();

      const input = {
        organizationId: String(org._id),
        channel: "voice" as const,
        address: contact.phoneNumber,
        messageId: "completed-job-resubmission",
        reply: "STOP",
      };

      const first = await enqueueCommunicationPreference(input);

      assert.ok(first.jobId);

      await recoverCommunicationPreferences(first.jobId);

      const second = await enqueueCommunicationPreference(input);

      assert.equal(first.jobId, second.jobId);

      await recoverCommunicationPreferences(second.jobId);

      const job = await CommunicationPreferenceJob
        .findById(first.jobId).lean();

      assert.equal(job?.status, "completed");
      assert.equal(job?.attempts, 1);

      assert.equal(
        await CommunicationPreferenceEvent.countDocuments({
          organization: org._id,
          channel: "voice",
          messageId: input.messageId,
        }),
        1
      );
    });

    await test("Immediate and scheduled recovery overlap", async () => {
      const contact = await createContact();

      const queued = await enqueueCommunicationPreference({
        organizationId: String(org._id),
        channel: "voice",
        address: contact.phoneNumber,
        messageId: "immediate-scheduled-overlap",
        reply: "STOP",
      });

      assert.ok(queued.jobId);

      await Promise.all([
        recoverCommunicationPreferences(),
        recoverCommunicationPreferences(queued.jobId),
        recoverCommunicationPreferences(queued.jobId),
      ]);

      const job = await CommunicationPreferenceJob
        .findById(queued.jobId).lean();

      assert.equal(job?.status, "completed");
      assert.equal(job?.attempts, 1);

      assert.equal(
        await CommunicationPreferenceEvent.countDocuments({
          organization: org._id,
          channel: "voice",
          messageId: "immediate-scheduled-overlap",
        }),
        1
      );

      assert.equal(
        await suppressed(contact, "voice"),
        true
      );
    });


    await test("Independent worker process concurrency", async () => {
      const contact = await createContact();

      const queued = await enqueueCommunicationPreference({
        organizationId: String(org._id),
        channel: "voice",
        address: contact.phoneNumber,
        messageId: "independent-worker-processes",
        reply: "STOP",
      });

      assert.ok(queued.jobId);

      const jobId = queued.jobId;

      const { execFile } = await import("node:child_process");
      const { promisify } = await import("node:util");

      const execute = promisify(execFile);

      const results = await Promise.allSettled(
        Array.from({ length: 5 }, () =>
          execute(
            process.execPath,
            [
              "--import",
              "tsx",
              "src/tests/preferenceWorkerChild.ts",
              jobId,
            ],
            {
              env: {
                ...process.env,
                PREFERENCE_TEST_MONGO_URI: replica.getUri(),
              },
              timeout: 60000,
            }
          )
        )
      );

      for (const result of results) {
        if (result.status === "rejected") {
          throw result.reason;
        }
      }

      const job = await CommunicationPreferenceJob
        .findById(jobId).lean();

      assert.equal(job?.status, "completed");
      assert.equal(job?.attempts, 1);
      assert.equal(job?.lockToken, "");

      assert.equal(
        await CommunicationPreferenceEvent.countDocuments({
          organization: org._id,
          channel: "voice",
          messageId: "independent-worker-processes",
        }),
        1
      );

      assert.equal(
        await suppressed(contact, "voice"),
        true
      );
    });

    await test("Lost lock ownership protection", async () => {
      const contact = await createContact();

      const queued = await enqueueCommunicationPreference({
        organizationId: String(org._id),
        channel: "voice",
        address: contact.phoneNumber,
        messageId: "lost-lock-ownership",
        reply: "STOP",
      });

      assert.ok(queued.jobId);

      const oldToken = "abandoned-worker-token";

      await CommunicationPreferenceJob.updateOne(
        { _id: queued.jobId },
        {
          $set: {
            status: "processing",
            attempts: 1,
            lockToken: oldToken,
            lockedAt: new Date(Date.now() - 600000),
          },
        }
      );

      await recoverCommunicationPreferences(
        queued.jobId
      );

      const staleUpdate =
        await CommunicationPreferenceJob.updateOne(
          {
            _id: queued.jobId,
            status: "processing",
            lockToken: oldToken,
          },
          {
            $set: {
              status: "failed",
              lastError: "Stale worker attempted update",
            },
          }
        );

      assert.equal(staleUpdate.matchedCount, 0);
      assert.equal(staleUpdate.modifiedCount, 0);

      const job = await CommunicationPreferenceJob
        .findById(queued.jobId).lean();

      assert.equal(job?.status, "completed");
      assert.equal(job?.attempts, 2);
      assert.equal(job?.lockToken, "");

      assert.equal(
        await suppressed(contact, "voice"),
        true
      );
    });


    async function updateTestContact(
      contactId: string,
      organizationId: string,
      body: Record<string, unknown>
    ) {
      let statusCode = 200;
      let response: any;

      const req = {
        params: { id: contactId },
        authUser: {
          id: String(new mongoose.Types.ObjectId()),
          role: "organization-admin",
          organizationId,
        },
        body,
      } as unknown as Request;

      const res = {
        status(code: number) {
          statusCode = code;
          return this;
        },
        json(value: unknown) {
          response = value;
          return this;
        },
      } as unknown as Response;

      await updateContact(req, res);

      return { statusCode, response };
    }


    await test("Explicit contact WhatsApp withdrawal persists without changing other channel permissions", async () => {
      const contact = await createContact();
      const result = await updateTestContact(
        String(contact._id), String(org._id),
        { name: "Updated after withdrawal", withdrawWhatsAppPermission: true },
      );
      assert.equal(result.statusCode, 200);
      assert.equal(await suppressed(contact, "whatsapp"), true);
      assert.equal(await suppressed(contact, "email"), false);
      assert.equal(await suppressed(contact, "voice"), false);
      const saved = await Contact.findById(contact._id);
      assert.equal(saved?.name, "Updated after withdrawal");
      assert.equal(saved?.optedIn, true);
      assert.equal(saved?.emailOptedIn, true);
      assert.equal(saved?.voiceConsentStatus, "opted_in");
      const eligibility = await checkContactEligibility(String(org._id), contact.phoneNumber);
      assert.equal(eligibility.eligible, false);
      assert.equal(eligibility.reason, "RECIPIENT_OPTED_OUT");

      const profileEdit = await updateTestContact(
        String(contact._id), String(org._id), { city: "Surat" },
      );
      assert.equal(profileEdit.statusCode, 200);
      assert.equal(await suppressed(contact, "whatsapp"), true);

      const repeated = await updateTestContact(
        String(contact._id), String(org._id), { withdrawWhatsAppPermission: true },
      );
      assert.equal(repeated.statusCode, 200);
      assert.equal(await suppressed(contact, "whatsapp"), true);

      // An ordinary permission edit must never remove the historical block.
      const attemptedPermission = await updateTestContact(
        String(contact._id), String(org._id),
        { optedIn: true, optInSource: "synthetic_test_fixture",
          optedInAt: new Date().toISOString() },
      );
      assert.ok([200, 400, 403, 409].includes(attemptedPermission.statusCode));
      assert.equal(await suppressed(contact, "whatsapp"), true);
      assert.equal((await checkContactEligibility(String(org._id), contact.phoneNumber)).eligible, false);
    });

    await test("Contact withdrawal rejects cross-organization and changed-phone requests", async () => {
      const contact = await createContact();
      const foreign = await updateTestContact(
        String(contact._id), String(otherOrg._id), { withdrawWhatsAppPermission: true },
      );
      assert.equal(foreign.statusCode, 404);
      const changed = await updateTestContact(
        String(contact._id), String(org._id),
        { phoneNumber: "919888887712", withdrawWhatsAppPermission: true },
      );
      assert.equal(changed.statusCode, 400);
      assert.equal(await suppressed(contact, "whatsapp"), false);
      assert.equal(await isCommunicationSuppressed(org._id, "whatsapp", "919888887712"), false);
      const contradictory = await updateTestContact(
        String(contact._id), String(org._id),
        { optedIn: true, optInSource: "synthetic_test_fixture",
          optedInAt: new Date().toISOString(), withdrawWhatsAppPermission: true },
      );
      assert.equal(contradictory.statusCode, 400);
      assert.equal(await suppressed(contact, "whatsapp"), false);
    });

    await test("New contact distinguishes pending permission from explicit WhatsApp withdrawal", async () => {
      for (const [phoneNumber, withdraw] of [
        ["919888887713", false], ["919888887714", true],
      ] as const) {
        let statusCode = 200;
        const req = {
          authUser: { id: String(new mongoose.Types.ObjectId()),
            role: "organization-admin", organizationId: String(org._id) },
          body: { name: "Synthetic create", phoneNumber,
            ...(withdraw ? { withdrawWhatsAppPermission: true } : {}) },
        } as unknown as Request;
        const res = {
          status(code: number) { statusCode = code; return this; },
          json() { return this; },
        } as unknown as Response;
        await createContactController(req, res);
        assert.equal(statusCode, 201);
        assert.equal(await isCommunicationSuppressed(org._id, "whatsapp", phoneNumber), withdraw);
        assert.equal(await isCommunicationSuppressed(org._id, "voice", phoneNumber), false);
      }
    });

    await test("Unchanged contact addresses preserve permissions", async () => {
      const contact = await createContact();

      const result = await updateTestContact(
        String(contact._id),
        String(org._id),
        {
          phoneNumber: contact.phoneNumber,
          email: contact.email!.toUpperCase(),
          name: "Updated Contact Name",
        }
      );

      assert.equal(result.statusCode, 200);

      const saved = await Contact.findById(contact._id);

      assert.equal(saved?.optedIn, true);
      assert.equal(saved?.emailOptedIn, true);
      assert.equal(saved?.consentStatus, "opted_in");
      assert.equal(saved?.voiceConsentStatus, "opted_in");
      assert.equal(saved?.name, "Updated Contact Name");
    });

    await test("Changed email resets only email permission", async () => {
      const contact = await createContact();

      const result = await updateTestContact(
        String(contact._id),
        String(org._id),
        { email: "changed-email@example.com" }
      );

      assert.equal(result.statusCode, 200);

      const saved = await Contact.findById(contact._id);

      assert.equal(saved?.emailOptedIn, false);
      assert.equal(saved?.optedIn, true);
      assert.equal(saved?.voiceConsentStatus, "opted_in");
    });

    await test("Changed phone resets phone-specific permissions", async () => {
      const contact = await createContact();

      const result = await updateTestContact(
        String(contact._id),
        String(org._id),
        { phoneNumber: "919888880001" }
      );

      assert.equal(result.statusCode, 200);

      const saved = await Contact.findById(contact._id);

      assert.equal(saved?.phoneNumber, "919888880001");
      assert.equal(saved?.optedIn, false);
      assert.equal(saved?.optInSource, "");
      assert.equal(saved?.optedInAt, null);
      assert.equal(saved?.consentApprovedAt, null);
      assert.equal(saved?.consentStatus, "pending");
      assert.equal(saved?.voiceConsentStatus, "pending");
      assert.equal(saved?.voiceConsentSource, "");
      assert.equal(saved?.voiceConsentAt, null);
      assert.equal(saved?.emailOptedIn, true);

      const eligibility = await checkContactEligibility(
        String(org._id),
        "919888880001"
      );

      assert.equal(eligibility.eligible, false);
    });

    await test("Cross-organization contact update rejected", async () => {
      const contact = await createContact();

      const result = await updateTestContact(
        String(contact._id),
        String(otherOrg._id),
        { name: "Unauthorized Change" }
      );

      assert.equal(result.statusCode, 404);

      const saved = await Contact.findById(contact._id);

      assert.equal(saved?.name, contact.name);
      assert.equal(saved?.optedIn, true);
    });

    await test("Contact address change preserves historical suppression", async () => {
      const contact = await createContact();

      await processCommunicationOptOutReply({
        organizationId: String(org._id),
        channel: "whatsapp",
        address: contact.phoneNumber,
        messageId: "address-change-suppression",
        reply: "STOP",
      });

      const result = await updateTestContact(
        String(contact._id),
        String(org._id),
        { phoneNumber: "919888880002" }
      );

      assert.equal(result.statusCode, 200);

      assert.equal(
        await suppressed(contact, "whatsapp"),
        true
      );

      const eligibility = await checkContactEligibility(
        String(org._id),
        contact.phoneNumber
      );

      assert.equal(eligibility.eligible, false);
      assert.equal(
        eligibility.reason,
        "RECIPIENT_OPTED_OUT"
      );
    });

    await test("Phone change cannot transfer permission evidence", async () => {
      const contact = await createContact();

      const result = await updateTestContact(
        String(contact._id),
        String(org._id),
        {
          phoneNumber: "919888880003",
          optedIn: true,
          optInSource: "synthetic_test_fixture",
          optedInAt: new Date().toISOString(),
        }
      );

      assert.equal(result.statusCode, 400);

      const saved = await Contact.findById(contact._id);

      assert.equal(saved?.phoneNumber, contact.phoneNumber);
      assert.equal(saved?.optedIn, true);
    });


    await test("Concurrent contact address updates", async () => {
      const contact = await createContact();

      const results = await Promise.all([
        updateTestContact(
          String(contact._id),
          String(org._id),
          { phoneNumber: "919888880011" }
        ),
        updateTestContact(
          String(contact._id),
          String(org._id),
          { phoneNumber: "919888880012" }
        ),
      ]);

      assert.ok(
        results.every(
          result => [200, 409].includes(result.statusCode)
        )
      );

      assert.ok(
        results.some(result => result.statusCode === 200)
      );

      const saved = await Contact.findById(contact._id);

      assert.ok(
        ["919888880011", "919888880012"]
          .includes(saved!.phoneNumber)
      );

      assert.equal(saved?.optedIn, false);
      assert.equal(saved?.optedInAt, null);
      assert.equal(saved?.consentStatus, "pending");
      assert.equal(saved?.voiceConsentStatus, "pending");
      assert.equal(saved?.emailOptedIn, true);

      const eligibility = await checkContactEligibility(
        String(org._id),
        saved!.phoneNumber
      );

      assert.equal(eligibility.eligible, false);
    });

    await test("Concurrent email and profile updates", async () => {
      const contact = await createContact();

      const results = await Promise.all([
        updateTestContact(
          String(contact._id),
          String(org._id),
          { email: "concurrent-update@example.com" }
        ),
        updateTestContact(
          String(contact._id),
          String(org._id),
          { city: "Surat" }
        ),
      ]);

      assert.ok(
        results.every(
          result => [200, 409].includes(result.statusCode)
        )
      );

      assert.ok(
        results.some(result => result.statusCode === 200)
      );

      const saved = await Contact.findById(contact._id);

      if (results[0].statusCode === 200) {
        assert.equal(
          saved?.email,
          "concurrent-update@example.com"
        );
        assert.equal(saved?.emailOptedIn, false);
      } else {
        assert.equal(saved?.email, contact.email);
        assert.equal(saved?.emailOptedIn, true);
      }

      if (results[1].statusCode === 200) {
        assert.equal(saved?.city, "Surat");
      }

      assert.equal(saved?.optedIn, true);
      assert.equal(saved?.voiceConsentStatus, "opted_in");
    });


    process.env.CAMPAIGN_DRY_RUN = "true";

    const campaignTestUser = new mongoose.Types.ObjectId();

    const campaignTestAccount = await WhatsAppAccount.create({
      organization: org._id,
      name: "Synthetic Campaign Account",
      provider: "meta-cloud-api",
      wabaId: "900000000001",
      phoneNumberId: "900000000002",
      displayPhoneNumber: "919000000000",
      status: "connected",
      isActive: true,
    });

    async function createTestCampaign() {
      return Campaign.create({
        organization: org._id,
        whatsAppAccount: campaignTestAccount._id,
        senderType: "cloud-api",
        name: "Synthetic Campaign Test",
        templateName: "synthetic_test",
        languageCode: "en_US",
        status: "draft",
        createdBy: campaignTestUser,
      });
    }

    async function addTestRecipient(
      campaignId: mongoose.Types.ObjectId,
      phoneNumber: string,
      overrides: Record<string, unknown> = {}
    ) {
      return CampaignRecipient.create({
        organization: org._id,
        campaign: campaignId,
        phoneNumber,
        name: "Synthetic Recipient",
        optedIn: true,
        optInSource: "synthetic_test_fixture",
        optedInAt: new Date(),
        status: "pending",
        ...overrides,
      });
    }


    await test("Contact withdrawal cancels a pending WhatsApp campaign recipient", async () => {
      const contact = await createContact();
      const campaign = await createTestCampaign();
      const recipient = await addTestRecipient(campaign._id, contact.phoneNumber);
      const result = await updateTestContact(
        String(contact._id), String(org._id), { withdrawWhatsAppPermission: true },
      );
      assert.equal(result.statusCode, 200);
      const saved = await CampaignRecipient.findById(recipient._id);
      assert.equal(saved?.status, "skipped");
      assert.equal(saved?.failureReason, "RECIPIENT_OPTED_OUT");
    });

    async function triggerTestCampaign(
      campaignId: string,
      organizationId = String(org._id),
      role = "organization-admin",
      expectedMode = "dry_run"
    ) {
      let statusCode = 200;
      let response: any;

      const req = {
        params: { id: campaignId },
        body: { expectedMode },
        authUser: {
          id: String(campaignTestUser),
          organizationId,
          role,
        },
      } as unknown as Request;

      const res = {
        status(code: number) {
          statusCode = code;
          return this;
        },
        json(body: unknown) {
          response = body;
          return this;
        },
      } as unknown as Response;

      await triggerCampaign(req, res);

      return { statusCode, response };
    }

    async function assertCampaignRollback(
      campaignId: mongoose.Types.ObjectId
    ) {
      const saved = await Campaign.findById(campaignId);

      assert.equal(saved?.status, "draft");

      assert.equal(
        await CampaignRun.countDocuments({
          campaign: campaignId,
        }),
        0
      );

      assert.equal(
        await CampaignRunRecipient.countDocuments({
          campaign: campaignId,
        }),
        0
      );
    }


    await test("Existing contact permission status can be repaired through explicit update", async () => {
      const contact = await createContact();

      await Contact.collection.updateOne(
        { _id: contact._id },
        { $unset: { consentStatus: "" } }
      );

      const result = await updateTestContact(
        String(contact._id),
        String(org._id),
        {
          optedIn: true,
          optInSource: contact.optInSource,
          optedInAt: contact.optedInAt!.toISOString(),
        }
      );

      assert.equal(result.statusCode, 200);

      const saved = await Contact.findById(contact._id);

      assert.equal(saved?.consentStatus, "opted_in");
      assert.equal(saved?.optInSource, contact.optInSource);
      assert.equal(
        saved?.optedInAt?.getTime(),
        contact.optedInAt?.getTime()
      );

      const campaign = await createTestCampaign();

      await addTestRecipient(
        campaign._id,
        contact.phoneNumber
      );

      const triggered = await triggerTestCampaign(
        String(campaign._id)
      );

      assert.equal(triggered.statusCode, 201);
      assert.equal(triggered.response.totalRecipients, 1);
    });

    await test("Campaign trigger creates dry-run execution", async () => {
      const campaign = await createTestCampaign();
      const contact = await createContact();

      await addTestRecipient(
        campaign._id,
        contact.phoneNumber
      );

      const result = await triggerTestCampaign(
        String(campaign._id)
      );

      assert.equal(result.statusCode, 201);
      assert.equal(result.response.totalRecipients, 1);

      const run = await CampaignRun.findById(
        result.response.runId
      );

      assert.equal(run?.mode, "dry_run");
      assert.equal(run?.status, "queued");
      assert.equal(run?.runNumber, 1);
      assert.equal(run?.sentCount, 0);
    });

    await test("Duplicate campaign trigger rejected", async () => {
      const campaign = await createTestCampaign();
      const contact = await createContact();

      await addTestRecipient(
        campaign._id,
        contact.phoneNumber
      );

      const first = await triggerTestCampaign(
        String(campaign._id)
      );

      const second = await triggerTestCampaign(
        String(campaign._id)
      );

      assert.equal(first.statusCode, 201);
      assert.equal(second.statusCode, 409);

      assert.equal(
        await CampaignRun.countDocuments({
          campaign: campaign._id,
        }),
        1
      );
    });

    await test("Concurrent campaign triggers create one run", async () => {
      const campaign = await createTestCampaign();
      const contact = await createContact();

      await addTestRecipient(
        campaign._id,
        contact.phoneNumber
      );

      const results = await Promise.all([
        triggerTestCampaign(String(campaign._id)),
        triggerTestCampaign(String(campaign._id)),
      ]);

      assert.deepEqual(
        results.map(r => r.statusCode).sort(),
        [201, 409]
      );

      assert.equal(
        await CampaignRun.countDocuments({
          campaign: campaign._id,
        }),
        1
      );
    });

    await test("Campaign excludes suppressed recipient", async () => {
      const campaign = await createTestCampaign();
      const contact = await createContact();

      await addTestRecipient(
        campaign._id,
        contact.phoneNumber
      );

      await processCommunicationOptOutReply({
        organizationId: String(org._id),
        channel: "whatsapp",
        address: contact.phoneNumber,
        messageId: "campaign-suppression-test",
        reply: "STOP",
      });

      const result = await triggerTestCampaign(
        String(campaign._id)
      );

      assert.equal(result.statusCode, 400);
      await assertCampaignRollback(campaign._id);
    });

    await test("Campaign excludes missing contact permission", async () => {
      const campaign = await createTestCampaign();
      const contact = await createContact();

      await Contact.updateOne(
        { _id: contact._id },
        {
          $set: {
            optedIn: false,
            consentStatus: "pending",
            optedInAt: null,
            optInSource: "",
          },
        }
      );

      await addTestRecipient(
        campaign._id,
        contact.phoneNumber
      );

      const result = await triggerTestCampaign(
        String(campaign._id)
      );

      assert.equal(result.statusCode, 400);
      await assertCampaignRollback(campaign._id);
    });

    await test("Campaign excludes inactive contact", async () => {
      const campaign = await createTestCampaign();
      const contact = await createContact();

      await Contact.updateOne(
        { _id: contact._id },
        { $set: { isActive: false } }
      );

      await addTestRecipient(
        campaign._id,
        contact.phoneNumber
      );

      const result = await triggerTestCampaign(
        String(campaign._id)
      );

      assert.equal(result.statusCode, 400);
      await assertCampaignRollback(campaign._id);
    });

    await test("Cross-organization campaign trigger rejected", async () => {
      const campaign = await createTestCampaign();
      const contact = await createContact();

      await addTestRecipient(
        campaign._id,
        contact.phoneNumber
      );

      const result = await triggerTestCampaign(
        String(campaign._id),
        String(otherOrg._id)
      );

      assert.equal(result.statusCode, 409);
      await assertCampaignRollback(campaign._id);
    });

    await test("Viewer cannot trigger campaign", async () => {
      const campaign = await createTestCampaign();

      const result = await triggerTestCampaign(
        String(campaign._id),
        String(org._id),
        "viewer"
      );

      assert.equal(result.statusCode, 403);
      await assertCampaignRollback(campaign._id);
    });

    await test("Empty campaign audience rolls back", async () => {
      const campaign = await createTestCampaign();

      const result = await triggerTestCampaign(
        String(campaign._id)
      );

      assert.equal(result.statusCode, 400);
      await assertCampaignRollback(campaign._id);
    });

    await test("Campaign recipient snapshot persisted", async () => {
      const campaign = await createTestCampaign();
      const contact = await createContact();

      const recipient = await addTestRecipient(
        campaign._id,
        contact.phoneNumber
      );

      const saved = await CampaignRecipient.findById(
        recipient._id
      );

      assert.equal(saved?.optedIn, true);
      assert.equal(
        saved?.optInSource,
        "synthetic_test_fixture"
      );

      assert.ok(saved?.optedInAt instanceof Date);

      const result = await triggerTestCampaign(
        String(campaign._id)
      );

      assert.equal(result.statusCode, 201);

      const snapshot = await CampaignRunRecipient.findOne({
        campaignRun: result.response.runId,
      });

      assert.equal(
        String(snapshot?.recipient),
        String(recipient._id)
      );

      assert.equal(
        snapshot?.phoneNumber,
        contact.phoneNumber
      );

      assert.equal(snapshot?.status, "pending");
      assert.equal(snapshot?.sentAt, null);
    });

    await test("Campaign execution mode mismatch rolls back", async () => {
      const campaign = await createTestCampaign();
      const contact = await createContact();

      await addTestRecipient(
        campaign._id,
        contact.phoneNumber
      );

      const result = await triggerTestCampaign(
        String(campaign._id),
        String(org._id),
        "organization-admin",
        "live"
      );

      assert.equal(result.statusCode, 409);
      await assertCampaignRollback(campaign._id);
    });

    await test("Campaign excludes missing recipient permission", async () => {
      const campaign = await createTestCampaign();
      const contact = await createContact();

      await addTestRecipient(
        campaign._id,
        contact.phoneNumber,
        {
          optedIn: false,
          optedInAt: null,
          optInSource: "",
        }
      );

      const result = await triggerTestCampaign(
        String(campaign._id)
      );

      assert.equal(result.statusCode, 400);
      await assertCampaignRollback(campaign._id);
    });


    await test("Unknown campaign role rejected", async () => {
      const campaign = await createTestCampaign();
      const contact = await createContact();

      await addTestRecipient(
        campaign._id,
        contact.phoneNumber
      );

      const result = await triggerTestCampaign(
        String(campaign._id),
        String(org._id),
        "unknown-role"
      );

      assert.equal(result.statusCode, 403);
      await assertCampaignRollback(campaign._id);
    });

    await test("Cross-organization sender rejected", async () => {
      const campaign = await createTestCampaign();
      const contact = await createContact();

      await addTestRecipient(
        campaign._id,
        contact.phoneNumber
      );

      const foreignAccount = await WhatsAppAccount.create({
        organization: otherOrg._id,
        name: "Foreign Synthetic Account",
        wabaId: "900000000003",
        phoneNumberId: "900000000004",
        displayPhoneNumber: "919000000001",
        status: "connected",
        isActive: true,
      });

      await Campaign.updateOne(
        { _id: campaign._id },
        {
          $set: {
            whatsAppAccount: foreignAccount._id,
          },
        }
      );

      const result = await triggerTestCampaign(
        String(campaign._id)
      );

      assert.equal(result.statusCode, 409);
      await assertCampaignRollback(campaign._id);
    });

    await test("Inactive sender account rejected", async () => {
      const campaign = await createTestCampaign();
      const contact = await createContact();

      await addTestRecipient(
        campaign._id,
        contact.phoneNumber
      );

      await WhatsAppAccount.updateOne(
        { _id: campaignTestAccount._id },
        { $set: { isActive: false } }
      );

      try {
        const result = await triggerTestCampaign(
          String(campaign._id)
        );

        assert.equal(result.statusCode, 409);
        await assertCampaignRollback(campaign._id);
      } finally {
        await WhatsAppAccount.updateOne(
          { _id: campaignTestAccount._id },
          { $set: { isActive: true } }
        );
      }
    });

    await test("Disconnected sender account rejected", async () => {
      const campaign = await createTestCampaign();
      const contact = await createContact();

      await addTestRecipient(
        campaign._id,
        contact.phoneNumber
      );

      await WhatsAppAccount.updateOne(
        { _id: campaignTestAccount._id },
        { $set: { status: "disconnected" } }
      );

      try {
        const result = await triggerTestCampaign(
          String(campaign._id)
        );

        assert.equal(result.statusCode, 409);
        await assertCampaignRollback(campaign._id);
      } finally {
        await WhatsAppAccount.updateOne(
          { _id: campaignTestAccount._id },
          { $set: { status: "connected" } }
        );
      }
    });

    await test("Missing sender account rejected", async () => {
      const campaign = await createTestCampaign();
      const contact = await createContact();

      await addTestRecipient(
        campaign._id,
        contact.phoneNumber
      );

      await Campaign.updateOne(
        { _id: campaign._id },
        {
          $set: {
            whatsAppAccount: new mongoose.Types.ObjectId(),
          },
        }
      );

      const result = await triggerTestCampaign(
        String(campaign._id)
      );

      assert.equal(result.statusCode, 409);
      await assertCampaignRollback(campaign._id);
    });

    await test("Campaign manager authorized for own organization", async () => {
      const campaign = await createTestCampaign();
      const contact = await createContact();

      await addTestRecipient(
        campaign._id,
        contact.phoneNumber
      );

      const result = await triggerTestCampaign(
        String(campaign._id),
        String(org._id),
        "campaign-manager"
      );

      assert.equal(result.statusCode, 201);

      const run = await CampaignRun.findById(
        result.response.runId
      );

      assert.equal(run?.mode, "dry_run");
      assert.equal(run?.totalRecipients, 1);
      assert.equal(run?.sentCount, 0);
    });


    async function queuedCampaignFixture() {
      assert.equal(process.env.CAMPAIGN_DRY_RUN, "true");

      const campaign = await createTestCampaign();
      const contact = await createContact();

      await addTestRecipient(
        campaign._id,
        contact.phoneNumber
      );

      const result = await triggerTestCampaign(
        String(campaign._id)
      );

      assert.equal(result.statusCode, 201);

      return {
        campaign,
        contact,
        runId: String(result.response.runId),
      };
    }

    async function assertNoMessages(runId: string) {
      assert.equal(
        await WhatsAppMessage.countDocuments({
          campaignRun: runId,
        }),
        0
      );
    }

    await test("Actual campaign dry-run execution", async () => {
      const { campaign, runId } =
        await queuedCampaignFixture();

      await processCampaignRun(runId);

      const run = await CampaignRun.findById(runId);
      const parent = await Campaign.findById(campaign._id);

      assert.equal(run?.status, "completed");
      assert.equal(run?.simulatedCount, 1);
      assert.equal(run?.sentCount, 0);
      assert.equal(parent?.status, "completed");

      assert.equal(
        await CampaignRunRecipient.countDocuments({
          campaignRun: runId,
          status: "simulated",
        }),
        1
      );

      await assertNoMessages(runId);
    });

    await test("Concurrent dry-run execution is idempotent", async () => {
      const { runId } = await queuedCampaignFixture();

      await Promise.all([
        processCampaignRun(runId),
        processCampaignRun(runId),
      ]);

      const run = await CampaignRun.findById(runId);

      assert.equal(run?.status, "completed");
      assert.equal(run?.simulatedCount, 1);
      assert.equal(run?.sentCount, 0);

      await assertNoMessages(runId);
    });

    await test("Unsubscribe after campaign queueing", async () => {
      const { contact, runId } =
        await queuedCampaignFixture();

      await processCommunicationOptOutReply({
        organizationId: String(org._id),
        channel: "whatsapp",
        address: contact.phoneNumber,
        messageId: "stop-after-campaign-queue",
        reply: "STOP",
      });

      await processCampaignRun(runId);

      const recipient = await CampaignRunRecipient.findOne({
        campaignRun: runId,
      });

      assert.equal(recipient?.status, "skipped");
      assert.equal(
        recipient?.failureReason,
        "RECIPIENT_OPTED_OUT"
      );

      await assertNoMessages(runId);
    });

    await test("Dry-run transaction rolls back on invalid parent", async () => {
      const { campaign, runId } =
        await queuedCampaignFixture();

      await Campaign.updateOne(
        { _id: campaign._id },
        { $set: { status: "paused" } }
      );

      await assert.rejects(
        processCampaignRun(runId),
        /Campaign is not available/
      );

      const run = await CampaignRun.findById(runId);

      assert.equal(run?.status, "queued");

      assert.equal(
        await CampaignRunRecipient.countDocuments({
          campaignRun: runId,
          status: "pending",
        }),
        1
      );

      await assertNoMessages(runId);
    });

    await test("Live execution blocked while dry-run enabled", async () => {
      const { runId } = await queuedCampaignFixture();

      await CampaignRun.updateOne(
        { _id: runId },
        { $set: { mode: "live" } }
      );

      await assert.rejects(
        processCampaignRun(runId),
        /Live campaign sending is disabled/
      );

      const run = await CampaignRun.findById(runId);
      assert.equal(run?.status, "queued");

      await assertNoMessages(runId);
    });

    for (const mode of ["", "live"]) {
      await test(
        "Super-admin rejects invalid mode: " + (mode || "missing"),
        async () => {
          const campaign = await createTestCampaign();
          const contact = await createContact();

          await addTestRecipient(
            campaign._id,
            contact.phoneNumber
          );

          const result = await triggerTestCampaign(
            String(campaign._id),
            String(org._id),
            "super-admin",
            mode
          );

          assert.equal(result.statusCode, 409);
          await assertCampaignRollback(campaign._id);
        }
      );
    }

    await test("Whitespace-only recipient permission rejected", async () => {
      const campaign = await createTestCampaign();
      const contact = await createContact();

      const recipient = await addTestRecipient(
        campaign._id,
        contact.phoneNumber
      );

      await CampaignRecipient.collection.updateOne(
        { _id: recipient._id },
        { $set: { optInSource: "   " } }
      );

      const result = await triggerTestCampaign(
        String(campaign._id)
      );

      assert.equal(result.statusCode, 400);
      await assertCampaignRollback(campaign._id);
    });

    await test("Future recipient permission date rejected", async () => {
      const campaign = await createTestCampaign();
      const contact = await createContact();

      await addTestRecipient(
        campaign._id,
        contact.phoneNumber,
        {
          optedInAt: new Date(Date.now() + 86400000),
        }
      );

      const result = await triggerTestCampaign(
        String(campaign._id)
      );

      assert.equal(result.statusCode, 400);
      await assertCampaignRollback(campaign._id);
    });

    await test("Unknown sending outcome requires reconciliation", async () => {
      const { campaign, runId } =
        await queuedCampaignFixture();

      await CampaignRun.updateOne(
        { _id: runId },
        { $set: { status: "running" } }
      );

      await CampaignRunRecipient.updateOne(
        { campaignRun: runId },
        { $set: { status: "send_unknown" } }
      );

      const secondContact = await createContact();

      const secondRecipient = await addTestRecipient(
        campaign._id,
        secondContact.phoneNumber
      );

      await CampaignRunRecipient.create({
        organization: org._id,
        campaign: campaign._id,
        campaignRun: runId,
        recipient: secondRecipient._id,
        phoneNumber: secondContact.phoneNumber,
        status: "pending",
      });

      const report = await inspectCampaignRunRecovery(runId);
      const result = await canSafelyResumeCampaignRun(runId);

      assert.equal(report.sendUnknown, 1);
      assert.equal(report.pending, 1);
      assert.equal(report.requiresReconciliation, true);
      assert.equal(result.canResume, false);

      await assertNoMessages(runId);
    });



    function emailReference(contact: Awaited<ReturnType<typeof createContact>>) {
      return {
        organization: org._id,
        contact: contact._id,
        email: contact.email!,
      };
    }

    await test("Email recipient permission and suppression", async () => {
      const contact = await createContact();
      const row = emailReference(contact);

      assert.equal(await isEmailRecipientEligible(row), true);

      await processCommunicationOptOutReply({
        organizationId: String(org._id),
        channel: "email",
        address: contact.email!,
        messageId: "phase2-email-stop",
        reply: "STOP",
      });

      assert.equal(await isEmailRecipientEligible(row), false);
    });

    await test("Email rejects ambiguous and invalid references", async () => {
      const row = emailReference(await createContact());

      assert.equal(await isEmailRecipientEligible({
        ...row,
        audienceContact: new mongoose.Types.ObjectId(),
      }), false);

      assert.equal(await isEmailRecipientEligible({
        ...row, email: "invalid",
      }), false);

      assert.equal(await isEmailRecipientEligible({
        ...row, contact: "invalid",
      }), false);
    });

    await test("Email address change invalidates snapshot", async () => {
      const contact = await createContact();
      const row = emailReference(contact);

      await Contact.updateOne({
        _id: contact._id,
      }, {
        $set: { email: "phase2-changed@example.com" },
      });

      assert.equal(await isEmailRecipientEligible(row), false);
    });

    await test("Email rejects missing permission and foreign organization", async () => {
      const contact = await createContact();
      const row = emailReference(contact);

      assert.equal(await isEmailRecipientEligible({
        ...row, organization: otherOrg._id,
      }), false);

      await Contact.updateOne({
        _id: contact._id,
      }, {
        $set: { emailOptedIn: false },
      });

      assert.equal(await isEmailRecipientEligible(row), false);
    });

    async function createEmailFixture() {
      const id = new mongoose.Types.ObjectId();
      const userId = new mongoose.Types.ObjectId();

      await EmailCampaign.collection.insertOne({
        _id: id,
        organization: org._id,
        name: "Synthetic phase 2 email",
        executionMode: "dry_run",
        status: "draft",
        subject: "Synthetic test",
        html: "<p>Synthetic test</p>",
        text: "Synthetic test",
        createdBy: userId,
        updatedBy: userId,
      } as any);

      return { id, userId };
    }

    await test("Email dry-run suppression and idempotency", async () => {
      const { id, userId } = await createEmailFixture();
      const allowed = await createContact();
      const blocked = await createContact();

      await processCommunicationOptOutReply({
        organizationId: String(org._id),
        channel: "email",
        address: blocked.email!,
        messageId: "phase2-dry-run-stop",
        reply: "STOP",
      });

      await EmailCampaignRecipient.collection.insertMany(
        [allowed, blocked].map(contact => ({
          organization: org._id,
          campaign: id,
          contact: contact._id,
          email: contact.email!,
          name: contact.name,
        })) as any
      );

      const run = await runDryEmailCampaign(
        org._id, id, userId, "phase2-dry-run"
      );

      assert.equal(run.simulatedCount, 1);
      assert.equal(run.skippedCount, 1);

      const again = await runDryEmailCampaign(
        org._id, id, userId, "phase2-dry-run"
      );

      assert.equal(String(again._id), String(run._id));

      assert.equal(await EmailCampaignRun.countDocuments({
        campaign: id,
      }), 1);
    });

    await test("Email request cannot cross execution modes", async () => {
      const run = await EmailCampaignRun.findOne({
        organization: org._id,
        requestId: "phase2-dry-run",
      });

      assert.ok(run);

      await assert.rejects(
        queueLiveEmailCampaign(
          org._id,
          new mongoose.Types.ObjectId(String(run.campaign)),
          new mongoose.Types.ObjectId(),
          "phase2-dry-run"
        ),
        /another execution mode/
      );
    });

    await test("Email execution requires active organization", async () => {
      await assert.rejects(
        runDryEmailCampaign(
          new mongoose.Types.ObjectId(),
          new mongoose.Types.ObjectId(),
          new mongoose.Types.ObjectId(),
          "phase2-missing-org"
        ),
        /Organization is no longer active/
      );
    });

    await test("Uncertain email run stays paused", async () => {
      const { id, userId } = await createEmailFixture();
      const runId = new mongoose.Types.ObjectId();

      await EmailCampaign.collection.updateOne(
        { _id: id },
        { $set: { status: "running", executionMode: "live" } }
      );

      await EmailCampaignRun.collection.insertOne({
        _id: runId,
        organization: org._id,
        campaign: id,
        createdBy: userId,
        requestId: "phase2-uncertain-email",
        runNumber: 1,
        mode: "live",
        status: "running",
        uncertainCount: 1,
        sentCount: 1,
        failedCount: 0,
        completedAt: null,
      } as any);

      await mongoose.connection.transaction(session =>
        finalizeIfFinished(runId, org._id, session)
      );

      const run = await EmailCampaignRun.findById(runId);
      const campaign = await EmailCampaign.findById(id);

      assert.equal(run?.status, "paused");
      assert.equal(campaign?.status, "paused");
      assert.equal(run?.completedAt, null);
    });

    function voiceReference(contact: Awaited<ReturnType<typeof createContact>>) {
      return {
        contactId: String(contact._id),
        snapshotPhoneNumber: contact.phoneNumber,
      };
    }

    async function validateVoice(
      contacts: Awaited<ReturnType<typeof createContact>>[]
    ) {
      return validatePlivoCampaignContacts({
        organizationId: String(org._id),
        contacts: contacts.map(voiceReference),
      });
    }

    await test("Voice validates recorded permission", async () => {
      await validateVoice([await createContact()]);
    });

    await test("Voice suppression blocks bulk authorization", async () => {
      const first = await createContact();
      const second = await createContact();

      await processCommunicationOptOutReply({
        organizationId: String(org._id),
        channel: "voice",
        address: second.phoneNumber,
        messageId: "phase2-voice-stop",
        reply: "STOP",
      });

      await assert.rejects(
        validateVoice([first, second]),
        /opted out/
      );
    });

    for (const [label, fields] of [
      ["missing", { voiceConsentStatus: "pending" }],
      ["future", { voiceConsentAt: new Date(Date.now() + 86400000) }],
      ["whitespace", { voiceConsentSource: "   " }],
    ] as const) {
      await test("Voice rejects " + label + " permission", async () => {
        const contact = await createContact();

        await Contact.collection.updateOne(
          { _id: contact._id },
          { $set: fields }
        );

        await assert.rejects(
          validateVoice([contact]),
          /opted-in pilot contact/
        );
      });
    }

    await test("Voice rejects foreign organization and changed number", async () => {
      const contact = await createContact();

      await assert.rejects(validatePlivoCampaignContacts({
        organizationId: String(otherOrg._id),
        contacts: [voiceReference(contact)],
      }));

      await assert.rejects(validatePlivoCampaignContacts({
        organizationId: String(org._id),
        contacts: [{
          ...voiceReference(contact),
          snapshotPhoneNumber: "919000009999",
        }],
      }));
    });

    await test("Voice live calling disabled", async () => {
      const contact = await createContact();
      process.env.PLIVO_LIVE_CAMPAIGNS_ENABLED = "false";

      await assert.rejects(authorizePlivoCampaignContact({
        organizationId: String(org._id),
        ...voiceReference(contact),
      }), /Live telephone campaigns are disabled/);
    });

    await test("Voice requires active organization", async () => {
      const contact = await createContact();

      await assert.rejects(validatePlivoCampaignContacts({
        organizationId: String(new mongoose.Types.ObjectId()),
        contacts: [voiceReference(contact)],
      }), /Organization is inactive or unavailable/);
    });



    process.env.META_APP_SECRET = "synthetic-phase3-secret";
    process.env.EMAIL_UNSUBSCRIBE_SIGNING_KEY = "a".repeat(64);

    const testApp = express();

    testApp.use(
      "/webhook",
      express.raw({ type: "application/json" }),
      whatsAppWebhookRoutes
    );

    testApp.use("/unsubscribe", emailUnsubscribeRoutes);

    const httpServer = testApp.listen(0, "127.0.0.1");
    await once(httpServer, "listening");

    try {
      const address = httpServer.address();
      assert.ok(address && typeof address !== "string");

      const baseUrl = "http://127.0.0.1:" + address.port;

      async function postWebhook(
        payload: unknown,
        valid = true,
        raw = false
      ) {
        const body = raw ? String(payload) : JSON.stringify(payload);

        const signature = createHmac(
          "sha256", process.env.META_APP_SECRET!
        ).update(body).digest("hex");

        return fetch(baseUrl + "/webhook", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-hub-signature-256":
              "sha256=" + (valid ? signature : "0".repeat(64)),
          },
          body,
        });
      }

      function messagePayload(phone: string, id: string) {
        return {
          id,
          from: phone,
          type: "text",
          text: { body: "STOP" },
          timestamp: String(Math.floor(Date.now() / 1000)),
        };
      }

      function webhookPayload(message: ReturnType<typeof messagePayload>) {
        return {
          object: "whatsapp_business_account",
          entry: [{
            id: campaignTestAccount.wabaId,
            changes: [{
              field: "messages",
              value: {
                metadata: {
                  phone_number_id: campaignTestAccount.phoneNumberId,
                },
                messages: [message],
              },
            }],
          }],
        };
      }

      const webhookFixture = await queuedCampaignFixture();
      const webhookMessage = messagePayload(
        webhookFixture.contact.phoneNumber,
        "synthetic-phase3-webhook-stop"
      );

      const stopPayload = webhookPayload(webhookMessage);

      await test("Signed webhook automatically suppresses STOP", async () => {
        const response = await postWebhook(stopPayload);
        assert.equal(response.status, 200);

        assert.equal(
          await suppressed(webhookFixture.contact, "whatsapp"),
          true
        );

        const row = await CampaignRunRecipient.findOne({
          campaignRun: webhookFixture.runId,
        });

        assert.equal(row?.status, "skipped");
      });

      await test("Duplicate signed webhook is idempotent", async () => {
        const before = await WhatsAppWebhookEvent.countDocuments();

        assert.equal((await postWebhook(stopPayload)).status, 200);
        assert.equal(await WhatsAppWebhookEvent.countDocuments(), before);

        assert.equal(await WhatsAppMessage.countDocuments({
          whatsAppAccount: campaignTestAccount._id,
          metaMessageId: webhookMessage.id,
          direction: "incoming",
        }), 1);
      });

      await test("Invalid webhook signature rejected", async () => {
        const contact = await createContact();
        const before = await WhatsAppWebhookEvent.countDocuments();

        const response = await postWebhook(
          webhookPayload(messagePayload(
            contact.phoneNumber, "invalid-signature"
          )),
          false
        );

        assert.equal(response.status, 401);
        assert.equal(await WhatsAppWebhookEvent.countDocuments(), before);
        assert.equal(await suppressed(contact, "whatsapp"), false);
      });

      await test("Malformed signed webhook rejected", async () => {
        const before = await WhatsAppWebhookEvent.countDocuments();

        for (const payload of [
          null,
          { object: "whatsapp_business_account", entry: [null] },
          {
            object: "whatsapp_business_account",
            entry: [{ changes: "invalid" }],
          },
        ]) {
          assert.equal((await postWebhook(payload)).status, 400);
        }

        assert.equal((await postWebhook("{", true, true)).status, 400);
        assert.equal(await WhatsAppWebhookEvent.countDocuments(), before);
      });

      await test("Foreign webhook account reference ignored", async () => {
        const contact = await createContact();
        const payload = webhookPayload(messagePayload(
          contact.phoneNumber, "unknown-account"
        ));

        payload.entry[0].id = "999999999999";

        const before = await WhatsAppWebhookEvent.countDocuments();

        assert.equal((await postWebhook(payload)).status, 200);
        assert.equal(await WhatsAppWebhookEvent.countDocuments(), before);
        assert.equal(await suppressed(contact, "whatsapp"), false);
      });

      async function storedEvent(
        overrides: Record<string, unknown> = {}
      ) {
        const contact = await createContact();
        const unique = new mongoose.Types.ObjectId().toString();

        const event = await WhatsAppWebhookEvent.create({
          organization: org._id,
          whatsAppAccount: campaignTestAccount._id,
          wabaId: campaignTestAccount.wabaId,
          phoneNumberId: campaignTestAccount.phoneNumberId,
          eventType: "message",
          eventId: unique,
          payload: messagePayload(contact.phoneNumber, unique),
          ...overrides,
        });

        return { event, contact };
      }

      await test("Active webhook processing lock protected", async () => {
        const { event, contact } = await storedEvent({
          processingStatus: "processing",
          processingAttempts: 1,
          processingLockedAt: new Date(),
        });

        assert.equal(await processStoredEvent(String(event._id)), false);
        assert.equal(await suppressed(contact, "whatsapp"), false);
      });

      await test("Historical missing webhook lock recovered", async () => {
        const { event, contact } = await storedEvent({
          processingStatus: "processing",
          processingAttempts: 1,
          processingLockedAt: null,
        });

        await WhatsAppWebhookEvent.collection.updateOne(
          { _id: event._id },
          { $set: { updatedAt: new Date(Date.now() - 600000) } }
        );

        assert.equal(await processStoredEvent(String(event._id)), true);
        assert.equal(await suppressed(contact, "whatsapp"), true);
      });

      await test("Exhausted webhook retries remain blocked", async () => {
        const { event, contact } = await storedEvent({
          processingStatus: "failed",
          processingAttempts: 10,
        });

        assert.equal(await processStoredEvent(String(event._id)), false);
        assert.equal(await suppressed(contact, "whatsapp"), false);
      });

      await test("Cross-organization stored webhook blocked", async () => {
        const { event, contact } = await storedEvent({
          organization: otherOrg._id,
        });

        await assert.rejects(
          processStoredEvent(String(event._id)),
          /WEBHOOK_ACCOUNT_SCOPE_INVALID/
        );

        const saved = await WhatsAppWebhookEvent.findById(event._id);

        assert.equal(saved?.processingStatus, "blocked");
        assert.equal(saved?.processed, false);
        assert.equal(await suppressed(contact, "whatsapp"), false);
      });

      await test("Delivery webhook cannot modify incoming message", async () => {
        await assert.rejects(
          syncWhatsAppDeliveryStatus(String(campaignTestAccount._id), {
            id: webhookMessage.id,
            status: "read",
          }),
          /WhatsApp message not found/
        );

        const message = await WhatsAppMessage.findOne({
          metaMessageId: webhookMessage.id,
        });

        assert.equal(message?.status, "delivered");
      });

      await test("Delivery status cannot move backwards", async () => {
        const contact = await createContact();
        const id = new mongoose.Types.ObjectId();
        const now = Math.floor(Date.now() / 1000);

        await WhatsAppMessage.collection.insertOne({
          _id: id,
          organization: org._id,
          whatsAppAccount: campaignTestAccount._id,
          recipient: contact.phoneNumber,
          direction: "outgoing",
          metaMessageId: "synthetic-status-sequence",
          status: "sent",
          statusUpdatedAt: new Date((now - 100) * 1000),
        } as any);

        for (const status of ["delivered", "read", "sent", "failed"]) {
          await syncWhatsAppDeliveryStatus(
            String(campaignTestAccount._id),
            {
              id: "synthetic-status-sequence",
              status,
              timestamp: String(now),
            }
          );
        }

        const message = await WhatsAppMessage.findById(id);
        assert.equal(message?.status, "read");
      });

      async function manualSuppression(
        phoneNumber: string,
        role: string
      ) {
        let status = 200;

        const req = {
          authUser: { role },
          body: {
            organizationId: String(org._id),
            phoneNumber,
            reason: "Synthetic suppression test",
          },
        } as unknown as Request;

        const res = {
          status(code: number) {
            status = code;
            return this;
          },
          json() { return this; },
        } as unknown as Response;

        await suppressWhatsAppNumber(req, res);
        return status;
      }

      await test("Unauthorized manual suppression rejected", async () => {
        const contact = await createContact();

        assert.equal(await manualSuppression(
          contact.phoneNumber, "viewer"
        ), 403);

        assert.equal(await suppressed(contact, "whatsapp"), false);
      });

      await test("Manual suppression cancels pending recipients", async () => {
        const fixture = await queuedCampaignFixture();

        assert.equal(await manualSuppression(
          fixture.contact.phoneNumber, "super-admin"
        ), 200);

        const row = await CampaignRunRecipient.findOne({
          campaignRun: fixture.runId,
        });

        assert.equal(row?.status, "skipped");
        assert.equal(await suppressed(fixture.contact, "whatsapp"), true);
      });

      async function unsubscribeFixture() {
        const contact = await createContact();
        const id = new mongoose.Types.ObjectId();
        const campaign = await createEmailFixture();

        await EmailCampaignRunRecipient.collection.insertOne({
          _id: id,
          organization: org._id,
          campaign: campaign.id,
          run: new mongoose.Types.ObjectId(),
          contact: contact._id,
          email: contact.email,
          status: "sent",
          idempotencyKey: String(id),
        } as any);

        const url = createEmailUnsubscribeUrl(
          String(org._id), String(id)
        );

        const token = url.split("/").pop()!;

        return { contact, token };
      }

      await test("Email unsubscribe GET is read-only and POST suppresses", async () => {
        const { contact, token } = await unsubscribeFixture();
        const url = baseUrl + "/unsubscribe/" + token;

        assert.equal((await fetch(url)).status, 200);
        assert.equal(await suppressed(contact, "email"), false);

        const response = await fetch(url, {
          method: "POST",
          body: new URLSearchParams({
            "List-Unsubscribe": "One-Click",
          }),
        });

        assert.equal(response.status, 200);
        assert.equal(await suppressed(contact, "email"), true);
      });

      await test("Tampered unsubscribe and unconfirmed request rejected", async () => {
        const { contact, token } = await unsubscribeFixture();

        const tampered = token.slice(0, -1) +
          (token.endsWith("a") ? "b" : "a");

        assert.equal((await fetch(
          baseUrl + "/unsubscribe/" + tampered,
          {
            method: "POST",
            body: new URLSearchParams({ confirm: "unsubscribe" }),
          }
        )).status, 404);

        assert.equal((await fetch(
          baseUrl + "/unsubscribe/" + token,
          {
            method: "POST",
            body: new URLSearchParams({ confirm: "invalid" }),
          }
        )).status, 400);

        assert.equal(await suppressed(contact, "email"), false);
      });

    } finally {
      await new Promise<void>(resolve =>
        httpServer.close(() => resolve())
      );
    }



    await test("Legacy approval is not contact permission", async () => {
      const contact = await createContact();

      await Contact.updateOne(
        { _id: contact._id },
        {
          $set: {
            optInSource: "admin_verified_existing_consent",
          },
        }
      );

      const result = await checkContactEligibility(
        String(org._id),
        contact.phoneNumber
      );

      assert.equal(result.eligible, false);
    });

    await test("Campaign rejects legacy-only master permission", async () => {
      const campaign = await createTestCampaign();
      const contact = await createContact();

      await Contact.updateOne(
        { _id: contact._id },
        {
          $set: {
            optInSource: "admin_verified_existing_consent",
          },
        }
      );

      await addTestRecipient(campaign._id, contact.phoneNumber);

      const result = await triggerTestCampaign(String(campaign._id));

      assert.equal(result.statusCode, 400);
      await assertCampaignRollback(campaign._id);
    });

    await test("Campaign rejects legacy-only recipient permission", async () => {
      const campaign = await createTestCampaign();
      const contact = await createContact();

      await addTestRecipient(
        campaign._id,
        contact.phoneNumber,
        {
          optInSource: "admin_verified_existing_consent",
          consentApprovedAt: new Date(),
        }
      );

      const result = await triggerTestCampaign(String(campaign._id));

      assert.equal(result.statusCode, 400);
      await assertCampaignRollback(campaign._id);
    });

    await test("Restored permission filter rejects legacy evidence", async () => {
      const valid = await createContact();
      const legacy = await createContact();

      await Contact.updateOne(
        { _id: legacy._id },
        {
          $set: {
            optInSource: "admin_verified_existing_consent",
          },
        }
      );

      const count = await Contact.countDocuments({
        _id: { $in: [valid._id, legacy._id] },
        ...activeContactPermissionFilter(),
      });

      assert.equal(count, 1);
    });


    console.log(`\nRESULT: ${passed}/100 DATABASE TESTS PASSED`);

  } finally {
    await mongoose.disconnect();
    await replica.stop();
  }
}

main().catch(error => {
  console.error("TEST FAILED:", error);
  process.exitCode = 1;
});

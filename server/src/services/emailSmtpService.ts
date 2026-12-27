
import nodemailer from "nodemailer";
import { Resolver } from "node:dns/promises";
import { isIP } from "node:net";

import {
  decryptEmailCredential,
} from "./emailCredentialService.js";

interface SmtpConfiguration {
  smtpHost: string;
  smtpPort: number;
  smtpSecurity: string;
  smtpUsername: string;
  smtpPasswordEncrypted: string;
}

export class SmtpConnectionError extends Error {}

export function isPublicIPv4(address: string) {
  if (isIP(address) !== 4) return false;

  const [a, b, c] = address.split(".").map(Number);

  return !(
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) ||
    (a === 192 && b === 88 && c === 99) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113)
  );
}

export async function createOrganizationSmtpTransport(
  configuration: SmtpConfiguration,
  organizationId: string
) {
  const hostname = configuration.smtpHost.trim().toLowerCase();

  const allowed = new Set(
    (process.env.EMAIL_SMTP_ALLOWED_HOSTS || "")
      .split(",")
      .map(value => value.trim().toLowerCase())
      .filter(Boolean)
  );

  if (!allowed.has(hostname)) {
    throw new SmtpConnectionError(
      "SMTP host is not authorized in the server configuration."
    );
  }

  const port = configuration.smtpPort;

  if (
    (port !== 465 && port !== 587) ||
    (port === 465 && configuration.smtpSecurity !== "tls") ||
    (port === 587 && configuration.smtpSecurity !== "starttls")
  ) {
    throw new SmtpConnectionError("Invalid SMTP port or TLS mode.");
  }

  if (
    !configuration.smtpUsername ||
    !configuration.smtpPasswordEncrypted
  ) {
    throw new SmtpConnectionError("Save SMTP credentials first.");
  }

  const resolver = new Resolver({ timeout: 3000, tries: 2 });

  let addresses: string[];

  try {
    addresses = await resolver.resolve4(hostname);
  } catch {
    throw new SmtpConnectionError("Unable to resolve the SMTP hostname.");
  }

  if (
    !addresses.length ||
    addresses.some(address => !isPublicIPv4(address))
  ) {
    throw new SmtpConnectionError(
      "SMTP hostname does not resolve exclusively to public IPv4 addresses."
    );
  }

  let password: string;

  try {
    password = decryptEmailCredential(
      configuration.smtpPasswordEncrypted,
      organizationId
    );
  } catch {
    throw new SmtpConnectionError("Unable to decrypt the saved SMTP password.");
  }

  return nodemailer.createTransport({
    host: addresses[0],
    port,
    secure: port === 465,
    requireTLS: port === 587,

    auth: {
      user: configuration.smtpUsername,
      pass: password,
    },

    tls: {
      servername: hostname,
      rejectUnauthorized: true,
      minVersion: "TLSv1.2",
    },

    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,

    disableFileAccess: true,
    disableUrlAccess: true,

    logger: false,
    debug: false,
  });
}

export async function verifyOrganizationSmtp(
  configuration: SmtpConfiguration,
  organizationId: string
) {
  const transport = await createOrganizationSmtpTransport(
    configuration,
    organizationId
  );

  try {
    await transport.verify();
  } catch (error) {
    const code = (error as { code?: string })?.code;

    if (code === "EAUTH") {
      throw new SmtpConnectionError(
        "SMTP authentication failed. Check username and password."
      );
    }

    throw new SmtpConnectionError(
      "SMTP connection failed. Check hostname, port, TLS and server connectivity."
    );
  } finally {
    transport.close();
  }
}


export class SmtpTestUncertainError extends Error {}

export async function sendOrganizationSmtpTest(
  configuration: SmtpConfiguration,
  organizationId: string,
  fromName: string,
  fromEmail: string
) {
  const recipient = configuration.smtpUsername.trim().toLowerCase();

  if (
    recipient !== fromEmail.trim().toLowerCase() ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)
  ) {
    throw new SmtpConnectionError(
      "The test sender must match the authenticated SMTP mailbox."
    );
  }

  const transport = await createOrganizationSmtpTransport(
    configuration,
    organizationId
  );

  try {
    const result = await transport.sendMail({
      from: {
        name: fromName || "SurelySend",
        address: recipient,
      },
      to: recipient,
      subject: "SurelySend SMTP Test Email",
      text: [
        "Hello,",
        "",
        "This is a test email from SurelySend.",
        "Your organization SMTP configuration has submitted a message successfully.",
        "",
        "SurelySend",
      ].join("\n"),

      envelope: {
        from: recipient,
        to: [recipient],
      },

      disableFileAccess: true,
      disableUrlAccess: true,
    });

    if (!result.accepted?.some((address: unknown) =>
      typeof address === "string" &&
      address.toLowerCase() === recipient
    )) {
      throw new SmtpTestUncertainError("SMTP acceptance was not confirmed.");
    }

    return {
      recipient,
      messageId: String(result.messageId || "").slice(0, 250),
    };
  } catch {
    throw new SmtpTestUncertainError(
      "Test email submission could not be confirmed. Check your mailbox before retrying."
    );
  } finally {
    transport.close();
  }
}

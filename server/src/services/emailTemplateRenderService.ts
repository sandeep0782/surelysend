type EmailMessage = {
  subject: string;
  html: string;
  text?: string;
};

type EmailVariables = Record<string, string>;

const supportedVariables = new Set([
  "customer_name",
  "customer_email",
  "brand_name",
  "unsubscribe_url",
]);

function escapeHtml(value: string) {
  const map: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };

  return value.replace(/[&<>"']/g, c => map[c]);
}

export function validateEmailVariables(message: EmailMessage) {
  const content = [
    message.subject,
    message.html,
    message.text || "",
  ];

  for (const field of content) {
    for (const match of field.matchAll(/\{\{([\s\S]*?)\}\}/g)) {
      const key = match[1].trim();

      if (!supportedVariables.has(key)) {
        throw new Error(
          "Email variable is not connected: " + key
        );
      }
    }

    const remaining = field.replace(/\{\{[\s\S]*?\}\}/g, "");

    if (remaining.includes("{{") || remaining.includes("}}")) {
      throw new Error("Invalid email variable syntax.");
    }
  }

  // Only the signed unsubscribe URL is supported in HTML
  // attributes at this stage. Other variables are text-only.
  for (const tag of message.html.matchAll(/<[^>]*>/g)) {
    const value = tag[0].replace(
      /\bhref\s*=\s*"\{\{\s*unsubscribe_url\s*\}\}"/gi,
      ""
    );

    if (value.includes("{{") || value.includes("}}")) {
      throw new Error(
        "Dynamic HTML attributes require a connected URL variable."
      );
    }
  }
}

export function renderEmailMessage(
  message: EmailMessage,
  variables: EmailVariables
) {
  validateEmailVariables(message);

  function render(value: string, html = false) {
    return value.replace(
      /\{\{([\s\S]*?)\}\}/g,
      (_, rawKey: string) => {
        const key = rawKey.trim();

        if (!Object.prototype.hasOwnProperty.call(variables, key)) {
          throw new Error("Missing email variable: " + key);
        }

        const result = variables[key];

        return html ? escapeHtml(result) : result;
      }
    );
  }

  const subject = render(message.subject)
    .replace(/[\r\n\u0000]/g, " ")
    .trim();

  if (!subject || subject.length > 250) {
    throw new Error("Rendered email subject is invalid.");
  }

  return {
    subject,
    html: render(message.html, true),
    text: render(message.text || ""),
  };
}

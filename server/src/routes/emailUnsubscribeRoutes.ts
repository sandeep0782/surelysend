
import { Router, urlencoded, type Response } from "express";
import { EmailCampaignRunRecipient } from "../models/EmailCampaignModels.js";

import {
  verifyEmailUnsubscribeToken,
  suppressEmailAddress,
  emailUnsubscribeConfigured,
} from "../services/emailUnsubscribeService.js";

const router = Router();

router.use(urlencoded({
  extended: false,
  limit: "2kb",
  parameterLimit: 4,
}));

router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'"
  );
  next();
});

function renderPage(
  res: Response,
  status: number,
  title: string,
  message: string,
  showForm = false
) {
  res.status(status).type("html").send(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} | SurelySend</title>
<style>
body{font-family:system-ui,sans-serif;background:#f7f9f8;color:#17251f;margin:0}
main{max-width:420px;margin:12vh auto;padding:28px;background:white;border:1px solid #dde6e0;border-radius:14px}
h1{font-size:24px}p{line-height:1.6;color:#48564e}
button{border:0;background:#007f60;color:white;padding:12px 20px;border-radius:8px;font-weight:600;cursor:pointer}
</style>
</head>
<body>
<main>
<strong>SurelySend</strong>
<h1>${title}</h1>
<p>${message}</p>
${showForm ? '<form method="post"><button type="submit" name="confirm" value="unsubscribe">Unsubscribe</button></form>' : ''}
</main>
</body>
</html>`);
}

async function findRecipient(token: string) {
  const reference = verifyEmailUnsubscribeToken(token);

  if (!reference) return null;

  return EmailCampaignRunRecipient.findOne({
    _id: reference.recipientId,
    organization: reference.organization,
    status: {
      $in: ["processing", "sent", "delivered", "uncertain", "bounced"],
    },
  }).select("organization email").lean();
}

// Opening a link does not change subscription status.
router.get("/:token", async (req, res) => {
  try {
    if (!emailUnsubscribeConfigured()) {
      renderPage(res, 503, "Unavailable", "Please try again later.");
      return;
    }

    const recipient = await findRecipient(String(req.params.token));

    if (!recipient) {
      renderPage(res, 404, "Link unavailable", "This unsubscribe link is invalid.");
      return;
    }

    renderPage(
      res,
      200,
      "Unsubscribe from emails",
      "Confirm that you no longer wish to receive marketing emails from this organization.",
      true
    );
  } catch {
    renderPage(res, 500, "Unavailable", "Please try again later.");
  }
});

// Explicit confirmation or supported one-click unsubscribe request.
router.post("/:token", async (req, res) => {
  try {
    if (
      !req.is("application/x-www-form-urlencoded") ||
      (
        req.body?.confirm !== "unsubscribe" &&
        req.body?.["List-Unsubscribe"] !== "One-Click"
      )
    ) {
      renderPage(res, 400, "Confirmation required", "Please confirm your request.");
      return;
    }

    const recipient = await findRecipient(String(req.params.token));

    if (!recipient) {
      renderPage(res, 404, "Link unavailable", "This unsubscribe link is invalid.");
      return;
    }

    await suppressEmailAddress(
      recipient.organization,
      recipient.email,
      "unsubscribed"
    );

    renderPage(
      res,
      200,
      "Unsubscribed",
      "You have been removed from future email campaigns from this organization."
    );
  } catch {
    renderPage(res, 500, "Unavailable", "Please try again later.");
  }
});

export default router;

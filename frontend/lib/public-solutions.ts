export type PublicSolution = {slug:string; name:string; title:string; intro:string; steps:[string,string][]; use:[string,string][]; limits:string; guide:string; faq:[string,string][]};
export const publicSolutions: PublicSolution[] = [
  {
    "slug": "whatsapp-marketing",
    "name": "WhatsApp Marketing",
    "title": "WhatsApp marketing and customer conversations",
    "intro": "Manage consented WhatsApp audiences, prepare authorised message templates, run business campaigns and inspect available delivery or conversation information. The connected sender and applicable provider rules determine what can be sent.",
    "steps": [
      [
        "Prepare the right audience",
        "Group the contacts who have agreed to receive the intended type of communication. Separate order updates from promotional offers, deduplicate records and remove opted-out recipients."
      ],
      [
        "Configure a sender and message",
        "Connect an authorised business sender through the supported configuration. Check the required template, variables, sender and campaign mode using non-sensitive test data."
      ],
      [
        "Test and monitor",
        "Send a test to authorised participants. Review the actual message and links, then inspect delivery and failure reports. Investigate errors instead of repeatedly retrying recipients who are unavailable or have withdrawn permission."
      ]
    ],
    "use": [
      [
        "Order confirmations",
        "Send a relevant order reference or dispatch update to the recipient who requested it. Avoid interpreting delivery as acceptance or payment."
      ],
      [
        "Product launches",
        "Share a catalogue or collection announcement with permission-based audiences; use the right message category and provide a clear opt-out process."
      ],
      [
        "Customer enquiries",
        "Review available conversations and respond to the specific customer request. Escalate unresolved issues to human support."
      ]
    ],
    "limits": "Access, delivery, template approval and reporting depend on sender settings, account permissions and provider policies. SurelySend is not affiliated with or endorsed by WhatsApp or Meta. Never use the platform to bypass provider limits or contact people without appropriate permission.",
    "guide": "/guides/responsible-customer-messaging",
    "faq": [
      [
        "Does SurelySend guarantee WhatsApp delivery?",
        "No. The sender configuration, recipient settings and provider restrictions can affect delivery. Review the status of each campaign run."
      ],
      [
        "Can an existing contact list be used for promotions automatically?",
        "No. A contact record alone is not evidence of permission for every type of communication. Check the purpose and applicable consent before selecting an audience."
      ]
    ]
  },
  {
    "slug": "email-marketing",
    "name": "Email Marketing",
    "title": "Email marketing, templates and campaign reports",
    "intro": "Prepare email campaigns using configured senders, audience lists and reusable email designs. Use product content when appropriate and review the sending, delivery and engagement information available from the connected email provider.",
    "steps": [
      [
        "Set up the sender",
        "Use an authorised sender identity. Review the sender verification status, sending-domain authentication and provider limits. Confirm that the reply address is monitored."
      ],
      [
        "Design and review the email",
        "Choose or create an email template. Check the subject, sender identity, product details, links and layout on small screens. Use simple text alternatives where appropriate and include the required unsubscribe mechanism for the relevant messages."
      ],
      [
        "Test the campaign and interpret results",
        "Use a test or dry-run workflow where available, then send only to the intended audience through the live configuration. Review delivery, bounce, open, click and reply data where the provider reports them. Suppress addresses that opt out or should no longer receive messages."
      ]
    ],
    "use": [
      [
        "Product collection newsletters",
        "Prepare a collection email with accurate imagery, prices and links. Check destination pages and remove unavailable products before sending."
      ],
      [
        "Business announcements",
        "Use a concise subject and relevant audience for company news, launches or permission-based offers. Keep marketing and necessary service communications distinct."
      ],
      [
        "Campaign improvement",
        "Compare reports across campaigns with similar audiences. Distinguish a provider-reported open or click from an actual purchase; use your orders or authorised conversion records to evaluate sales."
      ]
    ],
    "limits": "Email delivery, tracking and engagement depend on sender authentication, recipient systems, privacy settings and provider capabilities. Opens may be incomplete or unreliable. Honour opt-outs, monitor bounces and complaints, and avoid purchased or unpermissioned lists.",
    "guide": "/guides/responsible-customer-messaging",
    "faq": [
      [
        "Can I use my company email address?",
        "The existing platform supports configured SMTP or API sender arrangements. Use an authorised address with the required verification and sending-domain setup."
      ],
      [
        "Does the email report prove how many people purchased?",
        "No. Delivery and engagement events describe communication activity. Compare with validated conversion records if you need sales attribution."
      ]
    ]
  },
  {
    "slug": "ai-voice-calling",
    "name": "AI Voice Calling",
    "title": "AI voice agents and telephone campaign workflows",
    "intro": "Configure AI voice agents for defined business purposes, review test conversations, and prepare voice campaigns with call limits and reports. The existing platform has browser testing, telephone simulation and live-calling workflows; actual live access depends on the telephony and AI provider configuration.",
    "steps": [
      [
        "Define a narrow conversation purpose",
        "Prepare the agent's approved business information, language, opening disclosure and expected outcome. Define what it must not promise, what it must not collect and when a human should handle a question."
      ],
      [
        "Test before placing real calls",
        "Test the agent with authorised participants using non-sensitive scenarios. Review transcript accuracy, interruptions, spoken language, response quality, call endings and the meaning of summary fields. Verify simulation versus live execution mode."
      ],
      [
        "Prepare and review the calling campaign",
        "Select permitted contacts, set appropriate calling windows, duration and attempt limits, and verify the configured voice provider. Inspect call status and AI-generated summaries where enabled. Verify important outcomes with authorised records before taking action."
      ]
    ],
    "use": [
      [
        "Order confirmation",
        "Ask whether the customer wishes to confirm an existing order and capture a clear outcome. Human review should resolve ambiguous answers; never request an OTP or payment-card details."
      ],
      [
        "Appointment reminders",
        "Remind a person about a requested appointment with accurate date and time. Offer a way to correct a mistake or request assistance."
      ],
      [
        "Customer feedback",
        "Use a short, voluntary feedback conversation with a defined purpose. Respect refusal and avoid unnecessary personal questions."
      ]
    ],
    "limits": "Real calls require an authorised telephony connection, provider eligibility, appropriate recipient permission and applicable calling and disclosure requirements. AI responses, transcripts and summaries are fallible; the software cannot guarantee call connection, accuracy or customer acceptance. Do not use it to impersonate people, harass recipients or provide unreviewed high-stakes advice.",
    "guide": "/guides/responsible-customer-messaging",
    "faq": [
      [
        "Does the browser voice test place a telephone call?",
        "No. Browser testing is a conversation in the browser. A separate live telephone workflow requires the relevant configured telephony and AI services."
      ],
      [
        "Can AI automatically decide to cancel or fulfil an order?",
        "Use the agent's reported outcome as one input, not as proof. Review ambiguous transcripts and confirm the intended action against the order system before any irreversible decision."
      ]
    ]
  }
];

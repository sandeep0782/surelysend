export type PublicGuide = { slug: string; title: string; description: string; intro: string; sections: [string, string[]][]; tools: string[]; faq: [string, string][] };

export const publicGuides: PublicGuide[] = [
  {
    "slug": "marketplace-order-profit",
    "title": "Calculate actual profit on marketplace orders",
    "description": "Build a per-dispatch contribution model using net revenue, fees, returns and advertising, then compare it with settlement records.",
    "intro": "A seller can report higher gross sales while earning less money. A useful order-level model distinguishes a kept order from a returned shipment and separates profit from cash settlement. The examples below use hypothetical rupee amounts, not current marketplace charges.",
    "sections": [
      [
        "Gather the right numbers",
        [
          "Take the net revenue of a kept order from your sales record, use the landed product cost, and list the actual fee base and percentage, fixed charges, forward shipping, packaging and other charges separately. Keep recoverable tax amounts outside the profit calculation and include non-recoverable costs consistently. Use the seller account's actual fees rather than an advertised percentage.",
          "Use the same date range for dispatches, delivered orders and returns. Count returns and RTO once per dispatch; a cancellation before shipping is a different event. Estimate net return loss from unrecovered freight, packaging, deductions and product write-offs, after accounting for refunds and recoverable stock. Do not count a returned product as a full write-off if it can still be sold."
        ]
      ],
      [
        "Compare scenarios per 100 dispatched orders",
        [
          "Suppose a kept order earns ₹1,000 net revenue. Product cost is ₹500 and other kept-order charges are ₹230, leaving ₹270 before advertising. Advertising costs ₹20 per dispatch. A returned order loses ₹100 before advertising. At 20% returned shipments, there are 80 kept orders and 20 returned orders.",
          "Kept-order contribution before ads: 80 × ₹270 = ₹21,600. Return losses: 20 × ₹100 = ₹2,000. Advertising: 100 × ₹20 = ₹2,000. Total contribution: ₹17,600, or ₹176 per dispatch. At 30% returns, the same model yields ₹13,900 or ₹139 per dispatch. Ten additional returns lower contribution by ₹3,700.",
          "The ₹176 estimate is not a payout or net business profit. It excludes unentered overhead, taxes, inventory timing and additional charges. Use separate scenarios for categories with different cost or return patterns."
        ]
      ],
      [
        "Reconcile profit with settlements",
        [
          "Keep an order-level sheet with order ID, SKU, dispatch date, order status, actual charges, expected settlement amount, settlement reference and bank receipt. Record physical returns separately from marketplace-reported returns; inspect the product condition before treating stock as available again.",
          "Compare the bank receipt with the settlement report, not simply a paid status. Timing differences, earlier refund adjustments, withheld amounts and combined batch transfers may explain discrepancies. Keep unresolved items pending instead of forcing the profit model to match the bank balance."
        ]
      ],
      [
        "Use the tools in sequence",
        [
          "Enter actual seller inputs in the marketplace-specific calculator and compare at least two return assumptions. Use the break-even tool with a consistent positive contribution per unit and fixed overhead to estimate required volume. Do not use a gross margin that ignores returns as the break-even contribution."
        ]
      ]
    ],
    "tools": [
      "amazon-seller-calculator",
      "flipkart-seller-calculator",
      "meesho-seller-calculator",
      "marketplace-profit-calculator",
      "break-even-calculator",
      "cash-flow-calculator"
    ],
    "faq": [
      [
        "Can I use the same percentage fee for all products?",
        "Only if it matches the actual category, fee base, fulfilment and contractual terms. Compare seller statements by SKU."
      ],
      [
        "Does an order marked returned mean I have received the item?",
        "No. Separately record physical receipt, barcode or SKU, quantity and condition. A return status is not a warehouse inspection."
      ]
    ]
  },
  {
    "slug": "pricing-margin-and-markup",
    "title": "Set a product price using margin, markup and GST",
    "description": "Understand the different percentage bases for markup and margin, and calculate tax-exclusive and tax-inclusive amounts without mixing them.",
    "intro": "Pricing errors often happen because two percentages use different denominators, or because a tax-inclusive invoice is treated as revenue. Work consistently with a chosen cost basis and transaction-specific tax rate.",
    "sections": [
      [
        "Margin and markup are not interchangeable",
        [
          "Suppose a product costs ₹500 and sells for ₹750 before tax. The contribution before other expenses is ₹250. Markup is ₹250 ÷ ₹500 = 50%. Margin is ₹250 ÷ ₹750 = 33.33%. The percentage differs because markup divides by cost while margin divides by revenue.",
          "If your target margin is 30% on a product that costs ₹500, divide cost by (1 − 0.30) = ₹714.2857. At ₹714.29, the difference is about ₹214.29. Simply adding 30% to cost produces ₹650 and a margin of roughly 23.08%. These examples exclude marketplace fees and other costs."
        ]
      ],
      [
        "Convert between tax-inclusive and exclusive amounts",
        [
          "Use an illustrative rate of 18% solely to demonstrate the arithmetic, not as advice about the rate on any particular product. For a ₹1,000 taxable amount, the tax is ₹180 and the total is ₹1,180. To reverse the calculation, divide ₹1,180 by 1.18 to recover ₹1,000. Subtracting 18% of the inclusive amount would give ₹967.60, an incorrect tax-exclusive value.",
          "Choose the applicable rate and transaction treatment using current official guidance and your records. The calculator calculates the entered percentage; it does not classify a product or establish whether the supply is taxable."
        ]
      ],
      [
        "Build a price check before publishing a listing",
        [
          "Start with landed cost and add any actual per-order expenses that do not depend on the selling price. Use the markup or margin calculator to explore a starting selling price. If percentage selling fees are charged on revenue, model them using the seller calculator rather than treating them as fixed rupee costs.",
          "Compare the proposed price after discounts with the expected order contribution. Check whether the price is inclusive of tax, how rounding is handled in invoices, and whether actual shipping or packaging costs differ by product size. Keep a record of assumptions so another team member can reproduce the estimate."
        ]
      ],
      [
        "Check the result against the invoice",
        [
          "Test a simple amount by hand before using the calculator for an actual order. Compare net taxable amount, tax components and total with your accounting records. An invoice generator helps with layout and arithmetic; verify mandatory fields and transaction-specific compliance independently."
        ]
      ]
    ],
    "tools": [
      "markup-calculator",
      "profit-margin-calculator",
      "gst-calculator",
      "reverse-gst",
      "discount-calculator",
      "gst-invoice-generator"
    ],
    "faq": [
      [
        "Can I compare a tax-inclusive selling price against a tax-exclusive cost?",
        "Not directly if the tax components are recoverable or separately payable. Bring amounts to a consistent economic cost and revenue basis first."
      ],
      [
        "Is a high markup the same as a high final profit?",
        "No. Fees, discounts, returns, overhead and taxes not already included may lower actual profit."
      ]
    ]
  },
  {
    "slug": "shipping-label-print-check",
    "title": "Prepare and verify marketplace shipping labels",
    "description": "A practical 4 × 6 inch printing workflow for authorised seller PDFs, with page dimensions, barcode verification and document handling checks.",
    "intro": "A thermal shipping label is a working document, not simply a cropped picture. The address, order reference and barcode must remain readable after a PDF is cropped, scaled and printed. Use the original marketplace PDF and keep an unchanged copy.",
    "sections": [
      [
        "Identify the original format",
        [
          "Open the PDF and inspect its first and last pages. A 4 × 6 inch label is 101.6 × 152.4 mm, or 288 × 432 PDF points at 72 points per inch. A standard A4 document may contain both label and invoice. Do not assume every A4 file uses the same label region.",
          "Use the Flipkart cropper for the supported layout. For the manual Snapdeal cropper, use the preview and choose the retained region; all selected pages must match the same layout. If the preview shows differently placed barcodes, process those pages separately or keep the original format."
        ]
      ],
      [
        "Inspect the output before printing",
        [
          "Check each page for the shipping address, barcode, order identifier and all required carrier information. A crop can preserve visual dimensions yet clip a narrow barcode margin or the top of an address. Keep the required blank space around barcodes; do not stretch the artwork to fill the page.",
          "Count the generated pages against the input selection. Use PDF split for selected pages and PDF merge where an authorised workflow requires a combined PDF. A merge or rewrite may change interactive features or invalidate document signatures."
        ]
      ],
      [
        "Use one physical proof",
        [
          "Choose the correct paper size in your printer driver and check orientation. Use actual size (100%) when the intended label is already set to 4 × 6 inches, unless your carrier specifies another setting. Inspect a physical proof before printing a batch; printer drivers may apply additional scaling or margins.",
          "Scan the barcode with your usual scanner or warehouse process. Match the scanned reference to the order record, confirm address legibility and reject blurry or clipped output. Only then run the rest of the batch."
        ]
      ],
      [
        "Protect customer information",
        [
          "Shipping labels can contain personal addresses and phone numbers. Use only documents you are authorised to handle. Local processing reduces the need to upload an original file, but downloaded files, browser data and printer queues remain your responsibility. Delete working copies when no longer needed under your process.",
          "Cropping a PDF is not a reliable method of permanently redacting confidential data. For a document that must be safely redacted, use an appropriate redaction workflow and verify that the removed information cannot be recovered."
        ]
      ]
    ],
    "tools": [
      "flipkart-label-cropper",
      "snapdeal-label-cropper",
      "pdf-split",
      "pdf-merge",
      "pdf-rotate"
    ],
    "faq": [
      [
        "Does a successful PDF download guarantee carrier acceptance?",
        "No. Verify the original and output, paper dimensions, required label content and physical scan."
      ],
      [
        "Why does my print look smaller than the preview?",
        "Check both document page size and printer scaling. Avoid double scaling through browser print and printer driver settings."
      ]
    ]
  },
  {
    "slug": "document-and-image-workflow",
    "title": "Prepare product images and PDFs without losing important details",
    "description": "Choose when to resize, crop, compress, convert or merge files, and inspect the outputs before use.",
    "intro": "A smaller file is not automatically a better file. Product photos, labels and supporting documents serve different purposes. Choose the operation that meets the destination's actual requirements and keep the original.",
    "sections": [
      [
        "Start with dimensions, not file size alone",
        [
          "A portrait product photo at 1080 × 1440 has a 3:4 aspect ratio and 1,555,200 pixels. Reducing it to 540 × 720 maintains the ratio but leaves 388,800 pixels, one quarter of the pixel count. A 1000 × 1000 output has a different aspect ratio; use a crop or padding approach that does not stretch the product.",
          "Image resizing changes pixel dimensions. Compression controls how much information is encoded. Cropping removes areas outside the chosen frame. A format conversion may change transparency, metadata or compression behaviour. Pick the operation according to the output requirement."
        ]
      ],
      [
        "Preserve accurate product representation",
        [
          "Inspect fabric colour, motif placement, labels, edges and texture at the intended display size. Choose enough resolution for a buyer to inspect useful details. Lower quality settings can create blocks around fine patterns or soften text; compare the exported file with the original rather than trusting the slider.",
          "JPEG does not preserve an alpha transparency channel. For a transparent source, choose a suitable background when converting to JPEG, or keep a compatible format if transparency is necessary. Changing the file extension alone is not a valid format conversion."
        ]
      ],
      [
        "Select the right document operation",
        [
          "If a ten-page PDF contains three pages you need, use the split or extract workflow and verify page order. If you need to combine two authorised files, use PDF merge and confirm the total page count equals the intended input pages. Consider whether signatures, form fields or bookmarks need to be preserved.",
          "The PDF compressor attempts a structural rewrite and keeps the original when that is smaller. It is not an image downsampling service and cannot promise a target size. If a scanned file is still too big, check the destination limits and use a suitable document workflow instead."
        ]
      ],
      [
        "Perform a final quality check",
        [
          "Download into a temporary working folder, keep originals separate and open the output in the application that will actually use it. Check file type, dimensions, page order, legibility and transparency before uploading it to a marketplace or sending it to another person. Avoid processing sensitive files on shared devices."
        ]
      ]
    ],
    "tools": [
      "image-resizer",
      "image-compressor",
      "image-cropper",
      "png-to-jpg-converter",
      "pdf-merge",
      "pdf-split",
      "pdf-compressor"
    ],
    "faq": [
      [
        "Can I improve a blurry image by making it larger?",
        "Resizing increases pixel dimensions but does not restore detail that was missing from the original."
      ],
      [
        "Can I assume file processing removes sensitive metadata?",
        "No. Inspect the exported file if metadata matters, and do not treat a converter as a verified sanitisation or redaction system."
      ]
    ]
  },
  {
    "slug": "responsible-customer-messaging",
    "title": "Plan a responsible WhatsApp customer campaign",
    "description": "Prepare a consented audience, check message purpose, preview templates and interpret campaign delivery reports without mistaking delivery for sales.",
    "intro": "Business messaging is most useful when the recipient expects the message and it helps them complete a real task. Plan the campaign around permission, message relevance, accurate records and a clear way to stop unwanted communications.",
    "sections": [
      [
        "Separate transaction updates from promotions",
        [
          "An order update communicates information about an existing order. A festive offer or new collection announcement is promotional. Separate the lists and record the permission and purpose for each. A phone number on an order record should not automatically be treated as permission to send marketing.",
          "Check the applicable WhatsApp rules, your sender configuration, message category, template requirements and local law before sending. Do not use purchased contact lists or try to bypass provider restrictions."
        ]
      ],
      [
        "Prepare and review the audience",
        [
          "Before creating a campaign, remove duplicates, invalid or obsolete numbers and recipients who have withdrawn permission. Maintain evidence of the permission, its purpose, and any opt-out record. When an opt-out arrives, update the relevant suppression records so the recipient is not unintentionally added again.",
          "Check template variables using non-confidential test examples. For an order update, use only the necessary order details. For a promotional message, identify your business, explain the benefit plainly and provide a clear way to stop receiving offers. Never request OTPs, passwords or payment card details by campaign message."
        ]
      ],
      [
        "Use a small authorised test",
        [
          "Send a test only to authorised participants and review the rendering, correct identity, links, and variables before starting a larger campaign. Check whether the intended sender and approved template are selected when the configuration requires them.",
          "After sending, inspect the statuses reported by the service. A sent status is not necessarily delivery, and delivery does not establish a sale. Some failed messages may reflect invalid numbers or provider restrictions; investigate before any retry."
        ]
      ],
      [
        "Measure outcomes honestly",
        [
          "For example, a hypothetical campaign sends 100 messages, with 82 reported delivered and 40 reported read. Delivery among sent messages is 82%; reported reads among delivered messages are about 48.8%. These numbers are illustrative, not SurelySend usage data. Read reports may be incomplete and do not prove conversion.",
          "Measure actual conversions using your own order records and a clearly defined attribution method. Avoid sending the same offer repeatedly just because a recipient does not reply. Review complaints and opt-outs alongside outcomes."
        ]
      ]
    ],
    "tools": [
      "whatsapp-link-generator",
      "whatsapp-message-formatter",
      "whatsapp-message-length-checker",
      "utm-link-builder",
      "remove-duplicate-lines"
    ],
    "faq": [
      [
        "Does a generated WhatsApp link send messages?",
        "No. A link helps a visitor open a conversation; the visitor still controls sending. It is not permission for bulk marketing."
      ],
      [
        "Does an approved template guarantee every message will be delivered?",
        "No. Recipient settings, provider restrictions, sender status and other conditions affect delivery."
      ]
    ]
  }
];

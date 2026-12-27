import type { EmailDesignBlock } from "@/lib/email-campaign-api";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildLibraryPreview(
  blocks: EmailDesignBlock[],
  brandName = "YOUR BRAND"
) {
  const sections = blocks.map(block => {
    const color = /^#[a-f0-9]{6}$/i.test(block.color)
      ? block.color
      : "#008B69";

    const content = escapeHtml(
      block.content.replace(
        /\{\{brand_name\}\}/g,
        brandName
      )
    );

    const placeholder = (height: number, label: string) =>
      `<div style="height:${height}px;background:${color}12;
        border:1px solid ${color}30;border-radius:6px;
        display:flex;align-items:center;justify-content:center;
        color:${color};font-size:12px;letter-spacing:1px;">
        ${label}
      </div>`;

    const button = (label: string) =>
      `<div style="display:inline-block;background:${color};
        color:white;padding:12px 25px;border-radius:4px;
        font-size:14px;font-weight:600;">
        ${label}
      </div>`;

    if (block.type === "image" && !block.image) {
      return placeholder(180, "YOUR COLLECTION IMAGE");
    }

    if (block.type === "button" && !block.link) {
      return `<div style="text-align:center;padding:8px;">
        ${button(content || "Shop Now")}
      </div>`;
    }

    if (block.type === "dynamic_collection") {
      const config = block.dynamicCollection;
      const columns = config?.columns || 3;
      const count = Math.min(config?.productCount || 6, 6);

      return `<div style="display:grid;
        grid-template-columns:repeat(${columns},minmax(0,1fr));
        gap:12px;">
        ${Array.from({ length: count }, (_, index) => `
          <div style="border:1px solid #eeeeee;
            padding:8px;text-align:center;border-radius:6px;">
            ${placeholder(115, "PRODUCT " + (index + 1))}
            <div style="font-size:13px;margin:10px 0 5px;">
              Product Name
            </div>
            ${config?.showPrice !== false
              ? '<div style="font-size:13px;font-weight:bold;">₹ —</div>'
              : ""}
            ${config?.showButton !== false
              ? `<div style="margin-top:10px;">${button("Shop")}</div>`
              : ""}
          </div>
        `).join("")}
      </div>`;
    }

    if (block.type === "advanced_card" && block.advancedCard) {
      const card = block.advancedCard;

      return `<div style="padding:18px;background:${color}08;
        border-radius:8px;">
        ${placeholder(145, "YOUR PRODUCT IMAGE")}
        <h2 style="color:${color};font-size:24px;">
          ${content}
        </h2>
        <p style="color:#555555;font-size:15px;line-height:1.6;">
          ${escapeHtml(card.description)}
        </p>
        ${card.showButton
          ? button(escapeHtml(card.buttonText || "Shop Now"))
          : ""}
      </div>`;
    }

    if (block.type === "product" && !block.image) {
      return `<div style="text-align:center;">
        ${placeholder(160, "YOUR PRODUCT IMAGE")}
        <h3>${content || "Product Name"}</h3>
        ${button("Shop Now")}
      </div>`;
    }

    if (block.type === "heading") {
      return `<h2 style="margin:8px 0;color:${color};
        font-size:26px;line-height:1.25;">
        ${content}
      </h2>`;
    }

    if (block.type === "text") {
      return `<p style="color:#555555;font-size:15px;
        line-height:1.65;white-space:pre-wrap;">${content}</p>`;
    }

    if (block.type === "divider") {
      return '<hr style="border:0;border-top:1px solid #eeeeee;">';
    }

    return "";
  });

  return `<!doctype html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width,initial-scale=1">
    </head>
    <body style="margin:0;padding:20px;background:#f4f5f6;
      font-family:Arial,sans-serif;">
      <main style="max-width:600px;margin:auto;background:white;
        padding:25px;box-sizing:border-box;">
        ${sections.map(section =>
          `<div style="margin-bottom:16px;">${section}</div>`
        ).join("")}
      </main>
    </body>
    </html>`;
}

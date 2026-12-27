// Generated from the existing email designer renderers.

export interface EmailAdvancedCard {
  imagePosition: "left" | "right" | "top" | "bottom";
  imageWidth: number;
  alignment: "left" | "center" | "right";
  verticalAlignment: "top" | "middle" | "bottom";
  description: string;
  buttonText: string;
  backgroundColor: string;
  textColor: string;
  headingColor: string;
  buttonColor: string;
  buttonTextColor: string;
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
  padding: number;
  gap: number;
  headingSize: number;
  textSize: number;
  fontFamily: "Arial" | "Georgia" | "Verdana" | "Tahoma";
  headingBold: boolean;
  showPrice: boolean;
  showButton: boolean;
}

export interface EmailBlockAppearance {
  backgroundColor?: string;
  textColor?: string;
  fontFamily?: "Arial" | "Georgia" | "Verdana" | "Tahoma";
  fontSize?: number;
  fontWeight?: "normal" | "bold";
  letterSpacing?: number;
  alignment?: "left" | "center" | "right";
  paddingX?: number;
  paddingY?: number;
  imageWidth?: number;
  cornerRadius?: number;
}

export interface EmailDesignBlock {
  appearance?: EmailBlockAppearance;
  catalogDisplay?: {
    showPrice: boolean;
    showMrp: boolean;
    showDiscount: boolean;
  };
  hideProductButton?: boolean;
  dynamicCollection?: {
    collectionId: string;
    productCount: number;
    columns: 1 | 2 | 3;
    showPrice: boolean;
    showMrp: boolean;
    showDiscount: boolean;
    showButton: boolean;
  };
  catalogProductId?: string;
  catalogCollectionId?: string;
  catalogSnapshot?: {
    sellingPrice: number;
    mrp: number | null;
    currency: string;
  };
  advancedCard?: EmailAdvancedCard;
  id: string;
  type: "heading" | "text" | "image" |
        "button" | "divider" | "product" | "advanced_card" | "dynamic_collection";
  content: string;
  image: string;
  link: string;
  price: string;
  mrp?: string;
  columns?: 1 | 2 | 3;
  color: string;
}

export const defaultAdvancedCard: EmailAdvancedCard = {
  imagePosition: "left",
  imageWidth: 50,
  alignment: "left",
  verticalAlignment: "middle",
  description: "Discover our beautiful new collection.",
  buttonText: "Shop Now",
  backgroundColor: "#ffffff",
  textColor: "#444444",
  headingColor: "#222222",
  buttonColor: "#008b69",
  buttonTextColor: "#ffffff",
  borderColor: "#dddddd",
  borderWidth: 0,
  borderRadius: 8,
  padding: 16,
  gap: 12,
  headingSize: 24,
  textSize: 15,
  fontFamily: "Arial",
  headingBold: true,
  showPrice: true,
  showButton: true,
};

function advanced_escapeHtml(value: string) {
  const map: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };

  return value.replace(/[&<>"']/g, c => map[c]);
}

function advanced_safeUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function color(value: string, fallback: string) {
  return /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
}

function bounded(value: number, min: number, max: number) {
  return Number.isFinite(value)
    ? Math.max(min, Math.min(max, Math.round(value)))
    : min;
}

export function renderAdvancedCard(block: EmailDesignBlock) {
  const c = {...defaultAdvancedCard, ...block.advancedCard};

  const image = advanced_escapeHtml(advanced_safeUrl(block.image));
  const link = advanced_escapeHtml(advanced_safeUrl(block.link));
  const heading = advanced_escapeHtml(block.content);
  const description = advanced_escapeHtml(c.description).replace(/\n/g, "<br>");

  const padding = bounded(c.padding, 0, 40);
  const gap = bounded(c.gap, 0, 30);
  const ratio = bounded(c.imageWidth, 25, 75);
  const radius = bounded(c.borderRadius, 0, 30);
  const border = bounded(c.borderWidth, 0, 5);
  const headingSize = bounded(c.headingSize, 12, 40);
  const textSize = bounded(c.textSize, 10, 24);

  const align = ["left", "center", "right"].includes(c.alignment)
    ? c.alignment : "left";

  const valign = ["top", "middle", "bottom"].includes(c.verticalAlignment)
    ? c.verticalAlignment : "middle";

  const font = ["Arial", "Georgia", "Verdana", "Tahoma"].includes(c.fontFamily)
    ? c.fontFamily : "Arial";

  const horizontal =
    c.imagePosition === "left" || c.imagePosition === "right";

  const availableWidth = 560 - padding * 2 - border * 2;
  const imageWidth = horizontal
    ? Math.floor((availableWidth - gap) * ratio / 100)
    : availableWidth;

  const picture = image
    ? `<img src="${image}" alt="${heading}" width="${imageWidth}" style="display:block;width:100%;max-width:${imageWidth}px;height:auto;border:0;border-radius:${radius}px;">`
    : "";

  const price = c.showPrice && (block.price || block.mrp)
    ? `<p style="margin:12px 0;font-size:18px;font-weight:bold;">` +
      (block.mrp
        ? `<span style="font-size:13px;color:#888888;text-decoration:line-through;margin-right:8px;">${advanced_escapeHtml(block.mrp)}</span>`
        : "") +
      advanced_escapeHtml(block.price) + `</p>`
    : "";

  const button = c.showButton && link
    ? `<p style="margin:15px 0 0;"><a href="${link}" style="display:inline-block;background:${color(c.buttonColor, "#008b69")};color:${color(c.buttonTextColor, "#ffffff")};padding:12px 20px;border-radius:${radius}px;text-decoration:none;font-size:14px;">${advanced_escapeHtml(c.buttonText || "Shop Now")}</a></p>`
    : "";

  const content =
    (heading
      ? `<h2 style="margin:0 0 10px;color:${color(c.headingColor, "#222222")};font-size:${headingSize}px;font-weight:${c.headingBold ? "bold" : "normal"};line-height:1.3;">${heading}</h2>`
      : "") +
    (description
      ? `<p style="margin:0;font-size:${textSize}px;line-height:1.6;color:${color(c.textColor, "#444444")};">${description}</p>`
      : "") +
    price + button;

  const imageCell =
    `<td align="center" valign="${valign}" style="padding:0;">${picture}</td>`;

  const textCell =
    `<td align="${align}" valign="${valign}" style="text-align:${align};color:${color(c.textColor, "#444444")};font-family:${font},sans-serif;">${content}</td>`;

  let rows = "";

  if (!picture) {
    rows = `<tr>${textCell}</tr>`;
  } else if (horizontal) {
    const imageColumn =
      `<td width="${ratio}%" align="center" valign="${valign}">${picture}</td>`;

    const spacer =
      `<td width="${gap}" style="font-size:0;line-height:0;">&nbsp;</td>`;

    rows = c.imagePosition === "left"
      ? `<tr>${imageColumn}${spacer}${textCell}</tr>`
      : `<tr>${textCell}${spacer}${imageColumn}</tr>`;
  } else {
    const spacer =
      `<tr><td height="${gap}" style="font-size:0;line-height:0;">&nbsp;</td></tr>`;

    rows = c.imagePosition === "bottom"
      ? `<tr>${textCell}</tr>${spacer}<tr>${imageCell}</tr>`
      : `<tr>${imageCell}</tr>${spacer}<tr>${textCell}</tr>`;
  }

  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${color(c.backgroundColor, "#ffffff")};border:${border}px solid ${color(c.borderColor, "#dddddd")};border-radius:${radius}px;"><tr><td style="padding:${padding}px;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="table-layout:fixed;">${rows}</table></td></tr></table>`;
}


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

function safeUrl(value: string) {
  if (/^\{\{[a-z_]+\}\}$/.test(value)) return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}


function professionalColor(
  value: string | undefined,
  fallback: string
) {
  return typeof value === "string" &&
    /^#[0-9a-f]{6}$/i.test(value)
    ? value : fallback;
}

function professionalNumber(
  value: number | undefined,
  minimum: number,
  maximum: number,
  fallback: number
) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(minimum, Math.min(maximum, value))
    : fallback;
}

function professionalRowStyle(
  block: EmailDesignBlock,
  grouped = false
) {
  if (!block.appearance) {
    return grouped ? "padding:10px;" : "padding:16px 20px;";
  }

  const a = block.appearance;

  const x = professionalNumber(
    a.paddingX, 0, 48, grouped ? 10 : 20
  );

  const y = professionalNumber(
    a.paddingY, 0, 48, grouped ? 10 : 16
  );

  const background = professionalColor(
    a.backgroundColor, "#ffffff"
  );

  return `padding:${y}px ${x}px;background-color:${background};`;
}

function renderProfessionalBlock(
  block: EmailDesignBlock
): string | undefined {
  const a = block.appearance;

  if (!a) return undefined;

  const accent = professionalColor(
    block.color, "#008b69"
  );

  const foreground = professionalColor(
    a.textColor,
    block.type === "button"
      ? "#ffffff"
      : block.type === "heading"
        ? accent : "#333333"
  );

  const font = a.fontFamily &&
    ["Arial", "Georgia", "Verdana", "Tahoma"].includes(a.fontFamily)
      ? a.fontFamily : "Arial";

  const alignment = a.alignment &&
    ["left", "center", "right"].includes(a.alignment)
      ? a.alignment : "center";

  const fontSize = professionalNumber(
    a.fontSize, 10, 48,
    block.type === "heading" ? 32 : 16
  );

  const spacing = professionalNumber(
    a.letterSpacing, 0, 5, 0
  );

  const weight = a.fontWeight === "normal"
    ? "normal"
    : a.fontWeight === "bold" || block.type === "heading"
      ? "bold" : "normal";

  const radius = professionalNumber(
    a.cornerRadius, 0, 24, 0
  );

  const content = escapeHtml(block.content)
    .replace(/\n/g, "<br>");

  const image = escapeHtml(safeUrl(block.image));
  const link = escapeHtml(safeUrl(block.link));

  const textStyle =
    `font-family:${font},sans-serif;` +
    `font-size:${fontSize}px;color:${foreground};` +
    `font-weight:${weight};letter-spacing:${spacing}px;` +
    `text-align:${alignment};line-height:1.45;`;

  const widthPercent = professionalNumber(
    a.imageWidth, 10, 100, 100
  );

  const columns = block.type === "product"
    ? block.columns || 1 : 1;

  const paddingX = professionalNumber(
    a.paddingX, 0, 48, 20
  );

  const availableWidth = Math.max(
    80, Math.floor(600 / columns) - paddingX * 2
  );

  const pixelWidth = Math.max(
    1, Math.round(availableWidth * widthPercent / 100)
  );

  const picture = image
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="${alignment}">` +
      `<img src="${image}" alt="${escapeHtml(block.content)}" width="${pixelWidth}" style="display:block;width:100%;max-width:${pixelWidth}px;height:auto;border:0;border-radius:${radius}px;">` +
      `</td></tr></table>`
    : "";

  const button = (
    label: string,
    buttonTextColor = "#ffffff"
  ) => link
    ? `<table role="presentation" cellspacing="0" cellpadding="0" align="${alignment}"><tr>` +
      `<td bgcolor="${accent}" style="background-color:${accent};border-radius:${radius}px;">` +
      `<a href="${link}" style="display:inline-block;padding:13px 24px;color:${buttonTextColor};font-family:${font},sans-serif;font-size:14px;font-weight:bold;text-decoration:none;letter-spacing:${spacing}px;">${label}</a>` +
      `</td></tr></table>`
    : "";

  switch (block.type) {
    case "heading":
      return `<h2 style="margin:0;${textStyle}">${content}</h2>`;

    case "text":
      return `<p style="margin:0;${textStyle}">${content}</p>`;

    case "image":
      return link && picture
        ? `<a href="${link}" style="text-decoration:none;">${picture}</a>`
        : picture;

    case "button":
      return button(content || "Shop Now", foreground);

    case "divider":
      return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td style="height:1px;font-size:0;line-height:0;background-color:${accent};">&nbsp;</td></tr></table>`;

    case "product": {
      const price = block.price || block.mrp
        ? `<p style="margin:8px 0;font-family:${font},sans-serif;font-size:16px;font-weight:bold;text-align:${alignment};color:${foreground};">` +
          (block.mrp
            ? `<span style="font-size:12px;color:#888888;text-decoration:line-through;margin-right:6px;">${escapeHtml(block.mrp)}</span>`
            : "") +
          escapeHtml(block.price) +
          `</p>`
        : "";

      return picture +
        `<h3 style="margin:12px 0 4px;${textStyle}">${content}</h3>` +
        price +
        (block.hideProductButton ? "" : button("Shop Now"));
    }

    // Advanced Cards retain their existing renderer.
    // Dynamic collections retain their existing resolution process.
    default:
      return undefined;
  }
}

export function buildMarketingHtml(blocks: EmailDesignBlock[]) {
  const renderBlock = (block: EmailDesignBlock) => {
    const professional = renderProfessionalBlock(block);

    if (professional !== undefined) {
      return professional;
    }

    const content = escapeHtml(block.content).replace(/\n/g, "<br>");
    const image = escapeHtml(safeUrl(block.image));
    const link = escapeHtml(safeUrl(block.link));
    const color = /^#[a-f0-9]{6}$/i.test(block.color)
      ? block.color : "#008b69";

    const picture = image
      ? `<img src="${image}" alt="${escapeHtml(block.content)}" width="560" style="display:block;width:100%;max-width:560px;height:auto;border:0;">`
      : "";

    const cta = link
      ? `<a href="${link}" style="display:inline-block;background:${color};color:#ffffff;padding:13px 24px;text-decoration:none;border-radius:5px;">${content || "Shop Now"}</a>`
      : "";

    let body = "";

    switch (block.type) {
      case "advanced_card":
        body = renderAdvancedCard(block);
        break;
      case "heading":
        body = `<h2 style="margin:0;color:${color};font-size:26px;">${content}</h2>`;
        break;
      case "text":
        body = `<p style="margin:0;font-size:16px;line-height:1.6;">${content}</p>`;
        break;
      case "image":
        body = link ? `<a href="${link}">${picture}</a>` : picture;
        break;
      case "button":
        body = cta;
        break;
      case "divider":
        body = '<hr style="border:0;border-top:1px solid #dddddd;">';
        break;
      case "product":
        body = picture +
          `<h3 style="margin:15px 0 5px;">${content}</h3>` +
          `<p style="font-size:18px;font-weight:bold;">` +
          (block.mrp
            ? `<span style="font-size:13px;color:#888;text-decoration:line-through;margin-right:8px;">${escapeHtml(block.mrp)}</span>`
            : "") +
          `${escapeHtml(block.price)}</p>` +
          (link && !block.hideProductButton
            ? `<a href="${link}" style="display:inline-block;background:${color};color:white;padding:12px 24px;text-decoration:none;">Shop Now</a>`
            : "");
        break;
    }

    return body;
  };

  const rows: string[] = [];

  for (let i = 0; i < blocks.length;) {
    const block = blocks[i];
    const columns = block.columns || 1;

    if (block.type !== "product" || columns === 1) {
      rows.push(
        `<tr><td align="center" style="${professionalRowStyle(block)}">${renderBlock(block)}</td></tr>`
      );
      i++;
      continue;
    }

    const group: EmailDesignBlock[] = [];

    while (
      i < blocks.length &&
      group.length < columns &&
      blocks[i].type === "product" &&
      (blocks[i].columns || 1) === columns
    ) {
      group.push(blocks[i]);
      i++;
    }

    const width = Math.floor(100 / columns);
    const pixelWidth = Math.floor(560 / columns);

    const cards = group.map(product =>
      `<div class="email-product-column" style="display:inline-block;vertical-align:top;width:100%;max-width:${pixelWidth}px;">` +
      `<table role="presentation" width="100%" cellspacing="0" cellpadding="0">` +
      `<tr><td align="center" valign="top" style="${professionalRowStyle(product, true)}">` +
      renderBlock(product) +
      `</td></tr></table></div>`
    ).join("");

    rows.push(
      `<tr><td align="center" style="padding:10px;font-size:0;">` +
      `<div style="font-size:14px;">${cards}</div>` +
      `</td></tr>`
    );
  }

  const rowHtml = rows.join("");

  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f5f6;font-family:Arial,sans-serif;"><tr><td align="center"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;color:#222222;">${rowHtml}</table></td></tr></table>`;
}

export function buildMarketingText(blocks: EmailDesignBlock[]) {
  return blocks.map(block =>
    (block.type === "advanced_card"
      ? [
          block.content,
          block.advancedCard?.description,
          ...(block.advancedCard?.showPrice !== false
            ? [block.mrp, block.price] : []),
          ...(block.advancedCard?.showButton !== false
            ? [block.advancedCard?.buttonText, block.link] : []),
        ]
      : [
          block.content,
          block.mrp,
          block.price,
          block.type === "product" && block.hideProductButton
            ? "" : block.link,
        ])
      .filter(Boolean).join("\n")
  ).filter(Boolean).join("\n\n");
}


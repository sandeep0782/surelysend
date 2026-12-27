"use client";

import {
  DynamicCollectionEditor,
  defaultDynamicCollection,
} from "./email-dynamic-collection";

import { EmailCatalogRefresh } from "./email-catalog-refresh";

import { EmailProductCollectionPicker } from "./email-product-collection-picker";


import { useState } from "react";
import { EmailMediaPicker } from "./email-media-picker";
import {
  AdvancedCardEditor,
  defaultAdvancedCard,
  renderAdvancedCard,
} from "./email-advanced-card";
import {
  Plus, Trash2, Copy, ArrowUp, ArrowDown,
  Monitor, Smartphone
} from "lucide-react";
import type { EmailDesignBlock } from "@/lib/email-campaign-api";

const input =
  "w-full rounded-lg border px-3 py-2 text-sm";

const button =
  "inline-flex items-center justify-center gap-1 rounded-lg border bg-white px-3 py-2 text-xs hover:bg-gray-50";

const blockTypes: EmailDesignBlock["type"][] = [
  "heading", "text", "image", "button", "divider", "product"
];

const variables = [
  "customer_name",
  "customer_email",
  "brand_name",
  "product_name",
  "product_image",
  "product_price",
  "product_mrp",
  "product_url",
  "coupon_code",
  "collection_name",
  "collection_url",
  "website_url",
];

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
      case "dynamic_collection":
        body = `<div style="padding:24px;border:1px dashed #008b69;background:#f0fdf4;color:#065f46;"><strong>Dynamic Product Collection</strong><p style="font-size:13px;">${block.dynamicCollection?.productCount || 6} products will be selected at campaign execution.</p></div>`;
        break;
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

export function EmailTemplateBuilder({
  blocks,
  onChange,
  dynamic,
  organizationId,
}: {
  organizationId: string;
  blocks: EmailDesignBlock[];
  onChange: (blocks: EmailDesignBlock[]) => void;
  dynamic: boolean;
}) {
  const [mobile, setMobile] = useState(false);
  const [dragged, setDragged] = useState<string | null>(null);

  function add(type: EmailDesignBlock["type"]) {
    onChange([...blocks, {
      id: crypto.randomUUID(),
      type,
      content:
        type === "heading" ? "New Collection" :
        type === "button" ? "Shop Now" :
        type === "product" ? "Product Name" :
        type === "advanced_card" ? "New Collection" : "",
      ...(type === "advanced_card"
        ? {advancedCard: {...defaultAdvancedCard}} : {}),
      ...(type === "dynamic_collection"
        ? {dynamicCollection: {...defaultDynamicCollection}} : {}),
      image: "",
      link: "",
      price: "",
      mrp: "",
      columns: 1,
      color: "#008b69",
    }]);
  }

  function update(id: string, value: Partial<EmailDesignBlock>) {
    onChange(blocks.map(b => b.id === id ? {...b, ...value} : b));
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= blocks.length || from === to) return;
    const next = [...blocks];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {blockTypes.map(type => (
          <button
            key={type}
            type="button"
            className={button + " capitalize"}
            disabled={blocks.length >= 50}
            onClick={() => add(type)}
          >
            <Plus size={14}/> {type}
          </button>
        ))}

        <button
          type="button"
          className={button + " border-emerald-500 bg-emerald-50 text-emerald-700"}
          disabled={blocks.length >= 50}
          onClick={() => add("advanced_card")}
        >
          <Plus size={14}/> Advanced Card
        </button>

        <button
          type="button"
          className={button + " border-emerald-500 bg-emerald-50 text-emerald-700"}
          disabled={blocks.length >= 50}
          onClick={() => add("dynamic_collection")}
        >
          <Plus size={14}/> Dynamic Collection
        </button>
      </div>

      <EmailCatalogRefresh
        key={"refresh:" + organizationId}
        organizationId={organizationId}
        blocks={blocks}
        onChange={onChange}
      />

      <EmailProductCollectionPicker
        key={"picker:" + organizationId}
        organizationId={organizationId}
        blocks={blocks}
        onChange={onChange}
      />

      {dynamic && (
        <div className="rounded-lg bg-emerald-50 p-3">
          <p className="mb-2 text-sm font-medium">
            Available variable placeholders
          </p>
          <div className="flex flex-wrap gap-2">
            {variables.map(variable => (
              <button
                key={variable}
                type="button"
                className={button}
                onClick={() => {
                  void navigator.clipboard.writeText(
                    "{{" + variable + "}}"
                  );
                }}
              >
                {"{{" + variable + "}}"}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-gray-500">
            Click a variable to copy it into a content field.
          </p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          {blocks.map((block, index) => (
            <div
              key={block.id}
              className="space-y-3 rounded-xl border bg-white p-3"
              onDragOver={event => event.preventDefault()}
              onDrop={event => {
                event.preventDefault();
                const from = blocks.findIndex(b => b.id === dragged);
                if (from >= 0) move(from, index);
                setDragged(null);
              }}
            >
              <div className="flex flex-wrap items-center gap-1">
                <span
                  draggable
                  onDragStart={() => setDragged(block.id)}
                  onDragEnd={() => setDragged(null)}
                  className="mr-auto cursor-grab text-sm font-semibold capitalize"
                >
                  {index + 1}. {
                    block.type === "advanced_card"
                      ? "Advanced Card"
                      : block.type === "dynamic_collection"
                        ? "Dynamic Collection"
                        : block.type
                  }
                </span>

                <button type="button" className={button}
                  aria-label="Move up"
                  disabled={index === 0}
                  onClick={() => move(index, index - 1)}>
                  <ArrowUp size={14}/>
                </button>

                <button type="button" className={button}
                  aria-label="Move down"
                  disabled={index === blocks.length - 1}
                  onClick={() => move(index, index + 1)}>
                  <ArrowDown size={14}/>
                </button>

                <button type="button" className={button}
                  aria-label="Duplicate block"
                  disabled={blocks.length >= 50}
                  onClick={() => {
                    const next = [...blocks];
                    next.splice(index + 1, 0, {
                      ...block, id: crypto.randomUUID()
                    });
                    onChange(next);
                  }}>
                  <Copy size={14}/>
                </button>

                <button type="button" className={button + " text-red-600"}
                  aria-label="Remove block"
                  onClick={() => onChange(
                    blocks.filter(b => b.id !== block.id)
                  )}>
                  <Trash2 size={14}/>
                </button>
              </div>

              {block.type === "dynamic_collection" && (
                <DynamicCollectionEditor
                  key={organizationId + ":" + block.id}
                  organizationId={organizationId}
                  block={block}
                  onChange={value => update(block.id, value)}
                />
              )}

              {block.type === "advanced_card" && (
                <AdvancedCardEditor
                  block={block}
                  organizationId={organizationId}
                  onChange={value => update(block.id, value)}
                />
              )}

              {block.type !== "divider" &&
               block.type !== "dynamic_collection" &&
               block.type !== "advanced_card" && (
                <textarea
                  className={input}
                  rows={block.type === "text" ? 4 : 2}
                  placeholder="Content or image description"
                  value={block.content}
                  onChange={e => update(block.id, {
                    content: e.target.value
                  })}
                />
              )}

              {["image", "product"].includes(block.type) && (
                <input className={input}
                  placeholder="Public HTTPS image URL"
                  value={block.image}
                  onChange={e => update(block.id, {
                    image: e.target.value
                  })}/>
              )}

              {["image", "product"].includes(block.type) && (
                <EmailMediaPicker
                  organizationId={organizationId}
                  onSelect={url => update(block.id, {
                    image: url
                  })}
                />
              )}

              {["image", "button", "product"].includes(block.type) && (
                <input className={input}
                  placeholder="Destination HTTPS URL"
                  value={block.link}
                  onChange={e => update(block.id, {
                    link: e.target.value
                  })}/>
              )}

              {block.type === "product" && (
                <div className="space-y-2">
                  <label className="block space-y-1 text-xs font-medium">
                    <span>Product Layout</span>
                    <select
                      className={input}
                      value={block.columns || 1}
                      onChange={e => update(block.id, {
                        columns: Number(e.target.value) as 1 | 2 | 3
                      })}
                    >
                      <option value={1}>Full Width</option>
                      <option value={2}>2 Products per Row</option>
                      <option value={3}>3 Products per Row</option>
                    </select>
                  </label>

                  <button
                    type="button"
                    className={button}
                    onClick={() => onChange(
                      blocks.map(item =>
                        item.type === "product"
                          ? {...item, columns: block.columns || 1}
                          : item
                      )
                    )}
                  >
                    Apply layout to all products
                  </button>

                  <input
                    className={input}
                    placeholder="MRP, e.g. ₹2,499"
                    value={block.mrp || ""}
                    onChange={e => update(block.id, {
                      mrp: e.target.value
                    })}
                  />

                <input className={input}
                  placeholder="Price, e.g. ₹1,499"
                  value={block.price}
                  onChange={e => update(block.id, {
                    price: e.target.value
                  })}/>
                </div>
              )}

              {["heading", "button", "product"].includes(block.type) && (
                <label className="flex items-center gap-2 text-xs">
                  Colour
                  <input type="color"
                    value={block.color}
                    onChange={e => update(block.id, {
                      color: e.target.value
                    })}/>
                </label>
              )}
            </div>
          ))}

          {!blocks.length && (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-gray-500">
              Add your first content block above.
            </p>
          )}
        </div>

        <div className="min-w-0 self-start rounded-xl border bg-gray-100 p-3 lg:sticky lg:top-0">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-semibold">Live Preview</span>
            <div className="flex gap-1">
              <button type="button" className={button}
                aria-label="Desktop preview"
                onClick={() => setMobile(false)}>
                <Monitor size={16}/>
              </button>
              <button type="button" className={button}
                aria-label="Mobile preview"
                onClick={() => setMobile(true)}>
                <Smartphone size={16}/>
              </button>
            </div>
          </div>

          <iframe
            title="Marketing email preview"
            sandbox=""
            referrerPolicy="no-referrer"
            srcDoc={
              '<meta name="viewport" content="width=device-width, initial-scale=1">' +
              '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src https:; style-src \'unsafe-inline\';">' +
              buildMarketingHtml(blocks)
            }
            className="mx-auto block h-[650px] w-full rounded-lg bg-white lg:h-[calc(94dvh-100px)]"
            style={{maxWidth: mobile ? 375 : 600}}
          />
        </div>
      </div>
    </div>
  );
}

"use client";

import type {
  EmailAdvancedCard,
  EmailDesignBlock,
} from "@/lib/email-campaign-api";

import { EmailMediaPicker } from "./email-media-picker";

const input = "w-full rounded-lg border bg-white px-3 py-2 text-sm";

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

  const image = escapeHtml(safeUrl(block.image));
  const link = escapeHtml(safeUrl(block.link));
  const heading = escapeHtml(block.content);
  const description = escapeHtml(c.description).replace(/\n/g, "<br>");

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
        ? `<span style="font-size:13px;color:#888888;text-decoration:line-through;margin-right:8px;">${escapeHtml(block.mrp)}</span>`
        : "") +
      escapeHtml(block.price) + `</p>`
    : "";

  const button = c.showButton && link
    ? `<p style="margin:15px 0 0;"><a href="${link}" style="display:inline-block;background:${color(c.buttonColor, "#008b69")};color:${color(c.buttonTextColor, "#ffffff")};padding:12px 20px;border-radius:${radius}px;text-decoration:none;font-size:14px;">${escapeHtml(c.buttonText || "Shop Now")}</a></p>`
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

export function AdvancedCardEditor({
  block,
  organizationId,
  onChange,
}: {
  block: EmailDesignBlock;
  organizationId: string;
  onChange: (value: Partial<EmailDesignBlock>) => void;
}) {
  const card = {...defaultAdvancedCard, ...block.advancedCard};

  function update<K extends keyof EmailAdvancedCard>(
    key: K,
    value: EmailAdvancedCard[K]
  ) {
    onChange({advancedCard: {...card, [key]: value}});
  }

  function numberField(
    label: string,
    key: "imageWidth" | "padding" | "gap" | "borderWidth" |
         "borderRadius" | "headingSize" | "textSize",
    min: number,
    max: number
  ) {
    return (
      <label className="block space-y-1 text-xs font-medium">
        <span className="flex justify-between">
          {label}<span>{card[key]}</span>
        </span>
        <input
          type="range"
          className="w-full accent-emerald-600"
          min={min}
          max={max}
          value={card[key]}
          onChange={e => update(key, Number(e.target.value))}
        />
      </label>
    );
  }

  function colorField(
    label: string,
    key: "backgroundColor" | "textColor" | "headingColor" |
         "buttonColor" | "buttonTextColor" | "borderColor"
  ) {
    return (
      <label className="flex items-center justify-between gap-2 rounded-lg border p-2 text-xs">
        {label}
        <input
          type="color"
          value={card[key]}
          onChange={e => update(key, e.target.value)}
        />
      </label>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">
        Advanced Card Designer
      </div>

      <div className="space-y-2">
        <p className="text-xs font-semibold">Image Position</p>

        <div className="grid grid-cols-2 gap-2">
          {(["left", "right", "top", "bottom"] as const).map(position => (
            <button
              key={position}
              type="button"
              onClick={() => update("imagePosition", position)}
              className={
                "rounded-lg border p-3 text-xs capitalize " +
                (card.imagePosition === position
                  ? "border-emerald-500 bg-emerald-50"
                  : "bg-white")
              }
            >
              <div className={
                "mx-auto mb-2 flex h-12 max-w-24 gap-1 " +
                (position === "top" || position === "bottom"
                  ? "flex-col" : "flex-row")
              }>
                {(position === "left" || position === "top") && (
                  <div className="flex-1 rounded bg-emerald-200"/>
                )}

                <div className="flex flex-1 flex-col justify-center gap-1">
                  <div className="h-1.5 rounded bg-gray-400"/>
                  <div className="h-1 rounded bg-gray-300"/>
                  <div className="h-1 w-3/4 rounded bg-gray-300"/>
                </div>

                {(position === "right" || position === "bottom") && (
                  <div className="flex-1 rounded bg-emerald-200"/>
                )}
              </div>
              Image {position}
            </button>
          ))}
        </div>

        {(card.imagePosition === "left" ||
          card.imagePosition === "right") &&
          numberField("Image width (%)", "imageWidth", 25, 75)}
      </div>

      <label className="block space-y-1 text-xs font-medium">
        Heading
        <input
          className={input}
          maxLength={1000}
          value={block.content}
          onChange={e => onChange({content: e.target.value})}
        />
      </label>

      <label className="block space-y-1 text-xs font-medium">
        Description
        <textarea
          className={input}
          rows={4}
          maxLength={10000}
          value={card.description}
          onChange={e => update("description", e.target.value)}
        />
      </label>

      <input
        className={input}
        placeholder="Public HTTPS image URL"
        maxLength={2000}
        value={block.image}
        onChange={e => onChange({image: e.target.value})}
      />

      <EmailMediaPicker
        organizationId={organizationId}
        onSelect={url => onChange({image: url})}
      />

      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1 text-xs">
          Text Alignment
          <select
            className={input}
            value={card.alignment}
            onChange={e => update(
              "alignment",
              e.target.value as EmailAdvancedCard["alignment"]
            )}
          >
            <option value="left">Left</option>
            <option value="center">Center</option>
            <option value="right">Right</option>
          </select>
        </label>

        <label className="space-y-1 text-xs">
          Vertical Alignment
          <select
            className={input}
            value={card.verticalAlignment}
            onChange={e => update(
              "verticalAlignment",
              e.target.value as EmailAdvancedCard["verticalAlignment"]
            )}
          >
            <option value="top">Top</option>
            <option value="middle">Middle</option>
            <option value="bottom">Bottom</option>
          </select>
        </label>
      </div>

      <details open className="space-y-3 rounded-lg border p-3">
        <summary className="cursor-pointer text-sm font-medium">
          Typography
        </summary>

        <select
          className={input}
          value={card.fontFamily}
          onChange={e => update(
            "fontFamily",
            e.target.value as EmailAdvancedCard["fontFamily"]
          )}
        >
          {["Arial", "Georgia", "Verdana", "Tahoma"].map(font => (
            <option key={font}>{font}</option>
          ))}
        </select>

        {numberField("Heading size", "headingSize", 12, 40)}
        {numberField("Description size", "textSize", 10, 24)}

        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={card.headingBold}
            onChange={e => update("headingBold", e.target.checked)}
          />
          Bold heading
        </label>

        {colorField("Heading colour", "headingColor")}
        {colorField("Text colour", "textColor")}
      </details>

      <details className="space-y-3 rounded-lg border p-3">
        <summary className="cursor-pointer text-sm font-medium">
          Card Styling
        </summary>

        {colorField("Background", "backgroundColor")}
        {colorField("Border colour", "borderColor")}
        {numberField("Border thickness", "borderWidth", 0, 5)}
        {numberField("Corner radius", "borderRadius", 0, 30)}
        {numberField("Inner padding", "padding", 0, 40)}
        {numberField("Content gap", "gap", 0, 30)}
      </details>

      <details className="space-y-3 rounded-lg border p-3">
        <summary className="cursor-pointer text-sm font-medium">
          Product Pricing
        </summary>

        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={card.showPrice}
            onChange={e => update("showPrice", e.target.checked)}
          />
          Show product price
        </label>

        {card.showPrice && (
          <div className="grid grid-cols-2 gap-2">
            <input
              className={input}
              placeholder="MRP"
              maxLength={200}
              value={block.mrp || ""}
              onChange={e => onChange({mrp: e.target.value})}
            />
            <input
              className={input}
              placeholder="Selling price"
              maxLength={200}
              value={block.price}
              onChange={e => onChange({price: e.target.value})}
            />
          </div>
        )}
      </details>

      <details open className="space-y-3 rounded-lg border p-3">
        <summary className="cursor-pointer text-sm font-medium">
          Call to Action
        </summary>

        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={card.showButton}
            onChange={e => update("showButton", e.target.checked)}
          />
          Show button
        </label>

        {card.showButton && (
          <>
            <input
              className={input}
              placeholder="Button text"
              maxLength={200}
              value={card.buttonText}
              onChange={e => update("buttonText", e.target.value)}
            />

            <input
              className={input}
              placeholder="Destination HTTPS URL"
              maxLength={2000}
              value={block.link}
              onChange={e => onChange({link: e.target.value})}
            />

            {colorField("Button background", "buttonColor")}
            {colorField("Button text", "buttonTextColor")}
          </>
        )}
      </details>
    </div>
  );
}

"use client";

import PreviewImage from "next/image";
import type { ApprovedWhatsAppTemplate } from "@/lib/whatsapp-account-api";

interface Props {
  template?: ApprovedWhatsAppTemplate;
  variables: string[];
  onChange: (values: string[]) => void;
  headerImageUrl: string;
  onHeaderImageUrlChange: (url: string) => void;
  headerTextVariables: string[];
  onHeaderTextVariablesChange: (values: string[]) => void;
}

function getPlaceholders(text?: string): number[] {
  if (!text) return [];

  return [
    ...new Set(
      Array.from(text.matchAll(/\{\{(\d+)\}\}/g), (match) => Number(match[1])),
    ),
  ].sort((a, b) => a - b);
}

function renderText(text: string, values: string[]): string {
  return text.replace(/\{\{(\d+)\}\}/g, (_, n: string) => {
    const value = values[Number(n) - 1];
    return value?.trim() ? value : `{{${n}}}`;
  });
}

export default function TemplatePreview({
  template,
  variables,
  onChange,
  headerImageUrl,
  onHeaderImageUrlChange,
  headerTextVariables,
  onHeaderTextVariablesChange,
}: Props) {
  if (!template) return null;

  const header = template.components.find(
    (component) => component.type === "HEADER",
  );

  const body = template.components.find(
    (component) => component.type === "BODY",
  );

  const footer = template.components.find(
    (component) => component.type === "FOOTER",
  );

  const buttons = template.components.find(
    (component) => component.type === "BUTTONS",
  );

  const headerFormat = header?.format?.toUpperCase();

  const hasImageHeader = headerFormat === "IMAGE";
  const hasTextHeader = headerFormat === "TEXT";

  const headerPlaceholders = hasTextHeader ? getPlaceholders(header?.text) : [];

  const bodyPlaceholders = getPlaceholders(body?.text);

  const unsupportedHeader =
    headerFormat === "VIDEO" ||
    headerFormat === "DOCUMENT" ||
    headerFormat === "LOCATION";

  const updateHeaderVariable = (index: number, value: string) => {
    const next = [...headerTextVariables];
    next[index] = value;
    onHeaderTextVariablesChange(next);
  };

  const updateBodyVariable = (index: number, value: string) => {
    const next = [...variables];
    next[index] = value;
    onChange(next);
  };

  return (
    <div className="space-y-4 rounded-lg border p-4">
      <div>
        <h3 className="font-semibold">WhatsApp Template Preview</h3>

        <p className="mt-1 text-xs text-muted-foreground">
          Template: {template.name} ({template.language})
        </p>
      </div>

      {unsupportedHeader && (
        <div
          role="alert"
          className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
        >
          This template uses a {headerFormat} header. Sending this header type
          is not currently supported. Please select a supported template.
        </div>
      )}

      {hasImageHeader && (
        <div className="space-y-2">
          <label
            htmlFor="template-header-image"
            className="text-sm font-medium"
          >
            Header Image URL
          </label>

          <input
            id="template-header-image"
            type="url"
            required
            className="w-full rounded-md border bg-background p-3"
            placeholder="https://example.com/image.jpg"
            value={headerImageUrl}
            onChange={(e) => onHeaderImageUrlChange(e.target.value)}
          />

          <p className="text-xs text-muted-foreground">
            Enter a publicly accessible HTTPS image URL. The image must be
            accessible to Meta.
          </p>
        </div>
      )}

      {headerPlaceholders.length > 0 && (
        <div className="space-y-3">
          <h4 className="font-medium">Header Variables</h4>

          {headerPlaceholders.map((n) => (
            <div key={`header-${n}`} className="space-y-1">
              <label htmlFor={`header-variable-${n}`} className="text-sm">
                Header {`{{${n}}}`}
              </label>

              <input
                id={`header-variable-${n}`}
                type="text"
                required
                maxLength={500}
                className="w-full rounded-md border bg-background p-2"
                placeholder={`Enter header value for {{${n}}}`}
                value={headerTextVariables[n - 1] || ""}
                onChange={(e) => updateHeaderVariable(n - 1, e.target.value)}
              />
            </div>
          ))}
        </div>
      )}

      {bodyPlaceholders.length > 0 && (
        <div className="space-y-3">
          <h4 className="font-medium">Body Variables</h4>

          {bodyPlaceholders.map((n) => (
            <div key={`body-${n}`} className="space-y-1">
              <label htmlFor={`body-variable-${n}`} className="text-sm">
                Body {`{{${n}}}`}
              </label>

              <input
                id={`body-variable-${n}`}
                type="text"
                required
                maxLength={500}
                className="w-full rounded-md border bg-background p-2"
                placeholder={`Enter body value for {{${n}}}`}
                value={variables[n - 1] || ""}
                onChange={(e) => updateBodyVariable(n - 1, e.target.value)}
              />
            </div>
          ))}
        </div>
      )}

      <div className="rounded-lg bg-emerald-50 p-4 text-sm text-gray-900">
        {hasImageHeader && (
          <div className="mb-3">
            {headerImageUrl ? (
              <PreviewImage unoptimized width={0} height={0} style={{ width: "100%", height: "auto" }}
                key={headerImageUrl}
                src={headerImageUrl}
                alt="WhatsApp template header"
                className="max-h-64 w-full rounded-md object-contain"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
                onLoad={(e) => {
                  e.currentTarget.style.display = "block";
                }}
              />
            ) : (
              <div className="flex h-40 items-center justify-center rounded-md border border-dashed bg-white text-sm text-gray-500">
                Add an image URL to preview the header
              </div>
            )}
          </div>
        )}

        {header?.text && (
          <p className="mb-3 font-semibold whitespace-pre-wrap">
            {renderText(header.text, hasTextHeader ? headerTextVariables : [])}
          </p>
        )}

        {headerFormat && !["TEXT", "IMAGE"].includes(headerFormat) && (
          <p className="mb-3 text-xs text-gray-500">
            Header media: {headerFormat}
          </p>
        )}

        {body?.text && (
          <p className="whitespace-pre-wrap">
            {renderText(body.text, variables)}
          </p>
        )}

        {footer?.text && (
          <p className="mt-3 text-xs text-gray-500">{footer.text}</p>
        )}

        {buttons?.buttons?.map((button, index) => (
          <div
            key={index}
            className="mt-2 rounded border bg-white p-2 text-center text-blue-600"
          >
            {button.text}
          </div>
        ))}
      </div>
    </div>
  );
}

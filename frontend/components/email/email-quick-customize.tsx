"use client";

import PreviewImage from "next/image";
import { useEffect, useState } from "react";
import {
  Monitor, Smartphone, ImagePlus, Palette,
  Type, Package, Link2, Trash2, Plus,
} from "lucide-react";

import type { EmailDesignBlock } from "@/lib/email-campaign-api";
import { EmailMediaPicker } from "./email-media-picker";
import { DynamicCollectionEditor } from "./email-dynamic-collection";
import { EmailProductCollectionPicker } from "./email-product-collection-picker";
import {
  buildLibraryPreview,
  previewImageUrl,
  type PreviewProduct,
  type CollectionPreviews,
} from "./email-library-preview";

const input =
  "w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500";

const button =
  "inline-flex items-center justify-center gap-2 rounded-lg border bg-white px-3 py-2 text-xs font-medium hover:bg-gray-50";

const colors = [
  "#008B69", "#222222", "#86546E",
  "#B12C35", "#B58B42", "#304C80",
  "#7546A8", "#DB7028",
];

export function EmailQuickCustomize({
  organizationId,
  blocks,
  onChange,
}: {
  organizationId: string;
  blocks: EmailDesignBlock[];
  onChange: (blocks: EmailDesignBlock[]) => void;
}) {
  const [mobile, setMobile] = useState(false);
  const [previewBrand, setPreviewBrand] = useState("YOUR BRAND");

  const collectionRequests = JSON.stringify(
    blocks.filter(block =>
      block.type === "dynamic_collection" &&
      block.dynamicCollection?.collectionId
    ).map(block => ({
      id: block.id,
      collectionId: block.dynamicCollection!.collectionId,
      count: block.dynamicCollection!.productCount,
    }))
  );

  const previewKey = organizationId + ":" + collectionRequests;

  const [catalogPreview, setCatalogPreview] = useState<{
    key: string;
    items: CollectionPreviews;
  }>({
    key: "",
    items: {},
  });

  // Reset view state before committing a render for changed request inputs.
  const resetInputs1 = [organizationId, collectionRequests];
  const [previousResetInputs1, setPreviousResetInputs1] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs1 === null || resetInputs1.some((value, index) => !Object.is(value, previousResetInputs1[index]))) {
    setPreviousResetInputs1(resetInputs1);
    if (organizationId) setCatalogPreview({ key: organizationId + ":" + collectionRequests, items: {} });
  }
  useEffect(() => {
    if (!organizationId) return;

    const controller = new AbortController();

    const requests = JSON.parse(collectionRequests) as Array<{
      id: string;
      collectionId: string;
      count: number;
    }>;

    const key = organizationId + ":" + collectionRequests;

    async function loadCollection(request: typeof requests[number]) {
      try {
        const limit = Math.max(1, Math.min(request.count, 24));

        const response = await fetch(
          "/api/proxy/product-collections/admin/" +
          encodeURIComponent(organizationId) + "/" +
          encodeURIComponent(request.collectionId) +
          "/products?page=1&limit=" + limit,
          {
            credentials: "same-origin",
            cache: "no-store",
            signal: controller.signal,
          }
        );

        const result = await response.json();

        if (!response.ok || !result.success ||
            !Array.isArray(result.data?.items)) {
          throw new Error("Unable to load collection preview.");
        }

        if (!controller.signal.aborted) {
          setCatalogPreview(current =>
            current.key === key
              ? {
                ...current,
                items: {
                  ...current.items,
                  [request.id]:
                    result.data.items as PreviewProduct[],
                },
              }
              : current
          );
        }
      } catch {
        if (!controller.signal.aborted) {
          setCatalogPreview(current =>
            current.key === key
              ? {
                ...current,
                items: {
                  ...current.items,
                  [request.id]: null,
                },
              }
              : current
          );
        }
      }
    }

    void Promise.all(requests.map(loadCollection));

    return () => controller.abort();
  }, [organizationId, collectionRequests]);

  const currentCollectionPreviews =
    catalogPreview.key === previewKey
      ? catalogPreview.items : {};

  const brandBlock = blocks.find(
    block => block.type === "heading" &&
      block.content.includes("{{brand_name}}")
  );

  const accent = blocks.find(
    block => block.type === "button"
  )?.color || blocks[0]?.color || "#008B69";

  function update(
    id: string,
    value: Partial<EmailDesignBlock>
  ) {
    onChange(blocks.map(block =>
      block.id === id ? { ...block, ...value } : block
    ));
  }

  function applyColor(color: string) {
    onChange(blocks.map(block => ({
      ...block,
      color,
      ...(block.appearance ? {
        appearance: {
          ...block.appearance,
          ...(block.type === "heading"
            ? { textColor: color } : {}),
        },
      } : {}),
      ...(block.advancedCard ? {
        advancedCard: {
          ...block.advancedCard,
          headingColor: color,
          buttonColor: color,
        },
      } : {}),
    })));
  }

  function addImage(logo = false) {
    if (blocks.length >= 50) return;

    const image: EmailDesignBlock = {
      id: crypto.randomUUID(),
      type: "image",
      content: logo ? "Brand Logo" : "Collection Banner",
      image: "",
      link: "",
      price: "",
      color: accent,
    };

    if (logo) {
      onChange([image, ...blocks]);
    } else {
      const next = [...blocks];
      const index = next.findIndex(
        block => block.type === "text" ||
          block.type === "advanced_card" ||
          block.type === "dynamic_collection"
      );

      next.splice(index < 0 ? next.length : index, 0, image);
      onChange(next);
    }
  }

  function remove(id: string) {
    if (!window.confirm("Remove this section from the template?")) return;
    onChange(blocks.filter(block => block.id !== id));
  }

  function imageEditor(block: EmailDesignBlock) {
    const linked = Boolean(block.catalogProductId);

    return (
      <div className="space-y-2">
        {block.image ? (
          <PreviewImage unoptimized width={0} height={0} style={{ width: "100%", height: "auto" }}
            src={previewImageUrl(block.image)}
            alt={block.content || "Email image"}
            referrerPolicy="no-referrer"
            className="max-h-36 w-full rounded-lg border bg-gray-50 object-contain"
          />
        ) : (
          <div className="flex h-24 flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed bg-gray-50 text-xs text-gray-500">
            <ImagePlus size={22}/>
            Select an image
          </div>
        )}

        {linked ? (
          <p className="text-xs text-gray-500">
            Image supplied by the linked product catalogue.
          </p>
        ) : (
          <>
            <EmailMediaPicker
              organizationId={organizationId}
              onSelect={image => update(block.id, { image })}
            />

            {block.image && (
              <button
                type="button"
                className={button}
                onClick={() => update(block.id, { image: "" })}
              >
                <Trash2 size={13}/> Remove image
              </button>
            )}
          </>
        )}
      </div>
    );
  }

  const hasProfessionalStyle = blocks.some(
    block => Boolean(block.appearance)
  );

  const sectionBackground = blocks.find(
    block => block.type === "heading" &&
      block.id !== brandBlock?.id &&
      block.appearance?.backgroundColor
  )?.appearance?.backgroundColor || "#FFFFFF";

  function applyBackground(backgroundColor: string) {
    onChange(blocks.map(block => ({
      ...block,
      ...(block.appearance?.backgroundColor === sectionBackground
        ? {
          appearance: {
            ...block.appearance,
            backgroundColor,
          },
        } : {}),
      ...(block.advancedCard?.backgroundColor === sectionBackground
        ? {
          advancedCard: {
            ...block.advancedCard,
            backgroundColor,
          },
        } : {}),
    })));
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">

      <div className="space-y-4">

        <section className="space-y-3 rounded-xl border bg-white p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Palette size={17}/> 1. Branding
          </h3>

          <label className="block space-y-1 text-xs font-medium">
            Brand name in preview
            <input
              className={input}
              value={previewBrand}
              onChange={e => setPreviewBrand(e.target.value)}
            />
          </label>

          <p className="text-xs text-gray-500">
            The organization brand variable is resolved when
            the email is sent.
          </p>

          {brandBlock && (
            <label className="block space-y-1 text-xs font-medium">
              Brand heading
              <input
                className={input}
                value={brandBlock.content}
                onChange={e => update(brandBlock.id, {
                  content: e.target.value,
                })}
              />
            </label>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {colors.map(color => (
              <button
                key={color}
                type="button"
                aria-label={"Apply colour " + color}
                title={color}
                className="h-8 w-8 rounded-full border-2 border-white ring-1 ring-gray-300"
                style={{
                  backgroundColor: color,
                  outline: accent.toLowerCase() === color.toLowerCase()
                    ? "2px solid " + color : undefined,
                }}
                onClick={() => applyColor(color)}
              />
            ))}

            <input
              type="color"
              aria-label="Custom brand colour"
              value={accent}
              onChange={e => applyColor(e.target.value)}
              className="h-8 w-10 cursor-pointer rounded border"
            />
          </div>

          {hasProfessionalStyle && (
            <div className="grid grid-cols-2 gap-3 rounded-lg border bg-gray-50 p-3">
              <label className="space-y-2 text-xs font-medium">
                Section background
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={sectionBackground}
                    className="h-9 w-12 cursor-pointer rounded border"
                    onChange={e => applyBackground(e.target.value)}
                  />
                  <span className="font-mono text-xs text-gray-500">
                    {sectionBackground}
                  </span>
                </div>
              </label>

              <label className="space-y-2 text-xs font-medium">
                Heading font
                <select
                  className={input}
                  value={blocks.find(
                    block => block.type === "heading" &&
                      block.id !== brandBlock?.id
                  )?.appearance?.fontFamily || "Georgia"}
                  onChange={e => {
                    const fontFamily = e.target.value as
                      "Arial" | "Georgia" | "Verdana" | "Tahoma";

                    onChange(blocks.map(block =>
                      block.type === "heading" &&
                      block.id !== brandBlock?.id
                        ? {
                          ...block,
                          appearance: {
                            ...block.appearance,
                            fontFamily,
                          },
                        }
                        : block
                    ));
                  }}
                >
                  <option value="Georgia">Classic Serif</option>
                  <option value="Arial">Modern</option>
                  <option value="Verdana">Clean</option>
                  <option value="Tahoma">Minimal</option>
                </select>
              </label>
            </div>
          )}

          {!blocks.some(block =>
            block.type === "image" &&
            block.content === "Brand Logo"
          ) && (
            <button
              type="button"
              className={button}
              disabled={blocks.length >= 50}
              onClick={() => addImage(true)}
            >
              <Plus size={14}/> Add Brand Logo
            </button>
          )}

          {blocks.filter(block =>
            block.type === "image" &&
            block.content === "Brand Logo"
          ).map(block => (
            <div key={block.id} className="space-y-2">
              {imageEditor(block)}
              <button
                type="button"
                className={button}
                onClick={() => remove(block.id)}
              >
                Remove logo section
              </button>
            </div>
          ))}
        </section>

        <section className="space-y-4 rounded-xl border bg-white p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Type size={17}/> 2. Email Content
          </h3>

          {blocks.filter(block =>
            block.type === "heading" ||
            block.type === "text"
          ).filter(block =>
            block.id !== brandBlock?.id
          ).map((block, index) => (
            <label
              key={block.id}
              className="block space-y-1 text-xs font-medium"
            >
              {block.type === "heading"
                ? "Heading" : "Description"} {index + 1}

              {block.type === "heading" ? (
                <input
                  className={input}
                  value={block.content}
                  onChange={e => update(block.id, {
                    content: e.target.value,
                  })}
                />
              ) : (
                <textarea
                  rows={3}
                  className={input}
                  value={block.content}
                  onChange={e => update(block.id, {
                    content: e.target.value,
                  })}
                />
              )}
            </label>
          ))}
        </section>

        <section className="space-y-3 rounded-xl border bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <ImagePlus size={17}/> 3. Banner Images
            </h3>

            <button
              type="button"
              className={button}
              disabled={blocks.length >= 50}
              onClick={() => addImage()}
            >
              <Plus size={14}/> Add Banner
            </button>
          </div>

          {blocks.filter(block =>
            block.type === "image" &&
            block.content !== "Brand Logo"
          ).map((block, index) => (
            <div key={block.id} className="space-y-2 rounded-lg border p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">
                  Banner {index + 1}
                </span>
                <button
                  type="button"
                  title="Remove banner"
                  className={button}
                  onClick={() => remove(block.id)}
                >
                  <Trash2 size={14}/>
                </button>
              </div>

              {imageEditor(block)}

              <label className="block space-y-1 text-xs">
                Image link (optional)
                <input
                  className={input}
                  placeholder="https://yourwebsite.com"
                  value={block.link}
                  onChange={e => update(block.id, {
                    link: e.target.value,
                  })}
                />
              </label>
            </div>
          ))}
        </section>

        {blocks.some(block =>
          block.type === "dynamic_collection" ||
          block.type === "product" ||
          block.type === "advanced_card"
        ) && (
          <section className="space-y-4 rounded-xl border bg-white p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Package size={17}/> 4. Products & Collections
            </h3>

            {blocks.filter(block =>
              block.type === "dynamic_collection"
            ).map(block => (
              <DynamicCollectionEditor
                key={block.id}
                organizationId={organizationId}
                block={block}
                onChange={value => update(block.id, value)}
              />
            ))}

            {blocks.filter(block =>
              block.type === "product" ||
              block.type === "advanced_card"
            ).map(block => (
              <div key={block.id} className="space-y-3 rounded-lg border p-3">

                <label className="block space-y-1 text-xs font-medium">
                  Product or card heading
                  <input
                    className={input}
                    value={block.content}
                    disabled={Boolean(block.catalogProductId)}
                    onChange={e => update(block.id, {
                      content: e.target.value,
                    })}
                  />
                </label>

                {imageEditor(block)}

                {block.advancedCard && (
                  <label className="block space-y-1 text-xs font-medium">
                    Description
                    <textarea
                      rows={3}
                      className={input}
                      value={block.advancedCard.description}
                      onChange={e => update(block.id, {
                        advancedCard: {
                          ...block.advancedCard!,
                          description: e.target.value,
                        },
                      })}
                    />
                  </label>
                )}

                {!block.catalogProductId && (
                  <>
                    <label className="block space-y-1 text-xs">
                      Selling price
                      <input
                        className={input}
                        value={block.price}
                        onChange={e => update(block.id, {
                          price: e.target.value,
                        })}
                      />
                    </label>

                    <label className="block space-y-1 text-xs">
                      Destination link
                      <input
                        className={input}
                        value={block.link}
                        placeholder="https://yourwebsite.com"
                        onChange={e => update(block.id, {
                          link: e.target.value,
                        })}
                      />
                    </label>
                  </>
                )}

                {block.advancedCard && (
                  <label className="block space-y-1 text-xs">
                    Button text
                    <input
                      className={input}
                      value={block.advancedCard.buttonText}
                      onChange={e => update(block.id, {
                        advancedCard: {
                          ...block.advancedCard!,
                          buttonText: e.target.value,
                        },
                      })}
                    />
                  </label>
                )}
              </div>
            ))}

            <EmailProductCollectionPicker
              organizationId={organizationId}
              blocks={blocks}
              onChange={onChange}
            />
          </section>
        )}

        <section className="space-y-3 rounded-xl border bg-white p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Link2 size={17}/> 5. Action Buttons
          </h3>

          {blocks.filter(block =>
            block.type === "button"
          ).map((block, index) => (
            <div key={block.id} className="space-y-2">
              <label className="block space-y-1 text-xs font-medium">
                Button {index + 1} text
                <input
                  className={input}
                  value={block.content}
                  onChange={e => update(block.id, {
                    content: e.target.value,
                  })}
                />
              </label>

              <label className="block space-y-1 text-xs font-medium">
                Website link
                <input
                  className={input}
                  placeholder="https://yourwebsite.com"
                  value={block.link}
                  onChange={e => update(block.id, {
                    link: e.target.value,
                  })}
                />
              </label>

              {!block.link && (
                <p className="text-xs text-amber-700">
                  The button is visible in the preview. Add your website link before sending.
                </p>
              )}
            </div>
          ))}

          <button
            type="button"
            className={button}
            disabled={blocks.length >= 50}
            onClick={() => onChange([...blocks, {
              id: crypto.randomUUID(),
              type: "button",
              content: "Shop Now",
              image: "",
              link: "",
              price: "",
              color: accent,
            }])}
          >
            <Plus size={14}/> Add Button
          </button>
        </section>
      </div>

      <div className="sticky top-0 space-y-3 rounded-xl border bg-gray-50 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">
            Live Email Preview
          </h3>

          <div className="flex gap-1">
            <button
              type="button"
              className={button + (!mobile
                ? " border-emerald-500 text-emerald-700" : "")}
              onClick={() => setMobile(false)}
            >
              <Monitor size={14}/> Desktop
            </button>

            <button
              type="button"
              className={button + (mobile
                ? " border-emerald-500 text-emerald-700" : "")}
              onClick={() => setMobile(true)}
            >
              <Smartphone size={14}/> Mobile
            </button>
          </div>
        </div>

        <iframe
          title="Live email preview"
          sandbox=""
          referrerPolicy="no-referrer"
          srcDoc={buildLibraryPreview(
            blocks,
            previewBrand,
            currentCollectionPreviews
          )}
          className="mx-auto block h-[65vh] w-full rounded-lg border bg-white"
          style={{ maxWidth: mobile ? 390 : 760 }}
        />

        {blocks.some(block =>
          block.type === "dynamic_collection"
        ) && (
          <p className="text-xs text-gray-500">
            Select a collection to preview its current products. Product data is refreshed again at campaign execution.
          </p>
        )}

        <p className="text-xs text-gray-500">
          Changes are reflected immediately in the preview.
          Save the template to keep your changes.
        </p>
      </div>
    </div>
  );
}

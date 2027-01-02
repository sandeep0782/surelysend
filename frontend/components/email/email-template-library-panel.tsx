"use client";

import PreviewImage from "next/image";
import {
  isMasterSampleImage,
  MASTER_SAMPLE_IMAGES,
  previewImageUrl,
} from "@/components/email/email-library-preview";

import { useCallback, useEffect, useState } from "react";
import {
  Plus, Eye, Pencil, Copy, Search, RefreshCw,
  CheckCircle, CircleOff, Trash2, ArrowUp, ArrowDown,
} from "lucide-react";

import {
  Dialog, DialogContent, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";

import {
  emailMutation,
  type EmailDesignBlock,
} from "@/lib/email-campaign-api";

import type { LibraryTemplate } from "./email-template-gallery";
import { buildLibraryPreview } from "./email-library-preview";
import { defaultAdvancedCard } from "./email-advanced-card";

const input = "w-full rounded-md border bg-white px-3 py-2 text-sm";
const secondary = "inline-flex items-center justify-center gap-2 rounded-md border bg-white px-3 py-2 text-xs font-medium hover:bg-gray-50 disabled:opacity-50";
const primary = "inline-flex items-center justify-center gap-2 rounded-md bg-[#00A878] px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50";
const iconButton = "inline-flex items-center justify-center rounded-md border bg-white p-1.5 hover:bg-gray-50 disabled:opacity-50";

const categories = [
  "Products", "Promotions", "Brand", "Seasonal",
];

const blockTypes: EmailDesignBlock["type"][] = [
  "heading", "text", "image", "button",
  "divider", "product", "advanced_card",
  "dynamic_collection",
];

type MasterForm = Pick<
  LibraryTemplate,
  "name" | "subject" | "category" |
  "description" | "templateType" |
  "accentColor" | "designBlocks"
>;

const initialForm: MasterForm = {
  name: "",
  subject: "",
  category: "Products",
  description: "",
  templateType: "custom",
  accentColor: "#008B69",
  designBlocks: [],
};

async function request<T>(
  path = "",
  init: RequestInit = {}
): Promise<T> {
  const response = await fetch(
    "/api/proxy/email-campaigns/admin/template-library" + path,
    {
      ...init,
      credentials: "same-origin",
      cache: "no-store",
    }
  );

  const result = await response.json().catch(() => null);

  if (!response.ok || !result?.success) {
    throw new Error(
      result?.message || "Template library request failed."
    );
  }

  return result.data as T;
}

export default function EmailTemplateLibraryPanel() {
  const [templates, setTemplates] =
    useState<LibraryTemplate[]>([]);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [type, setType] = useState("all");
  const [status, setStatus] = useState("all");

  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [preview, setPreview] =
    useState<LibraryTemplate | null>(null);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] =
    useState<LibraryTemplate | null>(null);

  const [form, setForm] =
    useState<MasterForm>(initialForm);

  const fetchLoad = useCallback((active: () => boolean = () => true) => {
    return (request<{
        templates: LibraryTemplate[];
      }>()).then(async (data) => {
      if (!active()) return;
      setTemplates(data.templates || []);
    }).catch(err => {
      if (!active()) return;
      setError(err instanceof Error
        ? err.message : "Unable to load library.");
    }).finally(() => {
      if (!active()) return;
      setBusy(false);
    });
  }, []);

  function load() {
    setBusy(true);
    setError("");
    return fetchLoad();
  }

  useEffect(() => {
    let active = true;
    void fetchLoad(() => active);
    return () => { active = false; };
  }, [fetchLoad]);

  function edit(template?: LibraryTemplate) {
    setError("");
    setEditing(template || null);

    setForm(template ? {
      name: template.name,
      subject: template.subject,
      category: template.category,
      description: template.description,
      templateType: template.templateType,
      accentColor: template.accentColor,
      designBlocks: JSON.parse(
        JSON.stringify(template.designBlocks)
      ),
    } : {
      ...initialForm,
      designBlocks: [],
    });

    setOpen(true);
  }

  function updateBlock(
    id: string,
    values: Partial<EmailDesignBlock>
  ) {
    setForm(previous => ({
      ...previous,
      designBlocks: previous.designBlocks.map(block =>
        block.id === id
          ? { ...block, ...values }
          : block
      ),
    }));
  }

  function addBlock(type: EmailDesignBlock["type"]) {
    setForm(previous => ({
      ...previous,
      templateType: type === "dynamic_collection"
        ? "dynamic"
        : previous.templateType,
      designBlocks: [
        ...previous.designBlocks,
        {
          id: crypto.randomUUID(),
          type,
          content: type === "heading"
            ? "Your Heading"
            : type === "button"
              ? "Shop Now"
              : type === "product"
                ? "Product Name"
                : "",
          image: "",
          link: "",
          price: "",
          color: previous.accentColor,
          columns: 1,
          ...(type === "advanced_card" ? {
            advancedCard: { ...defaultAdvancedCard },
          } : {}),
          ...(type === "dynamic_collection" ? {
            dynamicCollection: {
              collectionId: "",
              productCount: 6,
              columns: 3 as const,
              showPrice: true,
              showMrp: true,
              showDiscount: true,
              showButton: true,
            },
          } : {}),
        },
      ],
    }));
  }

  function moveBlock(index: number, direction: number) {
    setForm(previous => {
      const blocks = [...previous.designBlocks];
      const next = index + direction;

      if (next < 0 || next >= blocks.length) {
        return previous;
      }

      [blocks[index], blocks[next]] =
        [blocks[next], blocks[index]];

      return { ...previous, designBlocks: blocks };
    });
  }

  async function save() {
    setBusy(true);
    setError("");
    setNotice("");

    try {
      const payload = {
        ...form,
        designBlocks: form.designBlocks.map(block => ({
          ...block,
          image: isMasterSampleImage(block.image) ? block.image : "",
          link: "",
        })),
      };

      await request(
        editing ? "/" + editing._id + "/design" : "",
        emailMutation(editing ? "PATCH" : "POST", payload)
      );

      setOpen(false);
      await load();
      setNotice("Master template saved as unpublished.");
    } catch (err) {
      setError(err instanceof Error
        ? err.message : "Unable to save template.");
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(template: LibraryTemplate) {
    setBusy(true);
    setError("");
    setNotice("");

    try {
      await request(
        "/" + template._id + "/status",
        emailMutation("PATCH", {
          isActive: !template.isActive,
        })
      );

      await load();

      setNotice(template.isActive
        ? "Template unpublished."
        : "Template published.");
    } catch (err) {
      setError(err instanceof Error
        ? err.message : "Unable to update status.");
    } finally {
      setBusy(false);
    }
  }

  async function duplicate(template: LibraryTemplate) {
    setBusy(true);
    setError("");
    setNotice("");

    try {
      await request(
        "/" + template._id + "/duplicate",
        emailMutation("POST", {})
      );

      await load();
      setNotice("Unpublished template copy created.");
    } catch (err) {
      setError(err instanceof Error
        ? err.message : "Unable to duplicate template.");
    } finally {
      setBusy(false);
    }
  }

  function previewHtml(blocks: EmailDesignBlock[]) {
    return buildLibraryPreview(blocks);
  }

  const filtered = templates.filter(template =>
    (category === "all" || template.category === category) &&
    (type === "all" || template.templateType === type) &&
    (status === "all" ||
      template.isActive === (status === "published")) &&
    [template.name, template.subject, template.description]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <section className="space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">
            Template Library
          </h1>
          <p className="text-sm text-gray-500">
            Manage reusable email designs for all organizations.
          </p>
        </div>

        <div className="flex gap-2">
          <button className={secondary} onClick={load} disabled={busy}>
            <RefreshCw size={14} /> Refresh
          </button>

          <button className={primary} onClick={() => edit()}>
            <Plus size={16} /> Create Master Template
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["Total Templates", templates.length],
          ["Published", templates.filter(t => t.isActive).length],
          ["Custom", templates.filter(t => t.templateType === "custom").length],
          ["Dynamic", templates.filter(t => t.templateType === "dynamic").length],
        ].map(([label, count]) => (
          <div key={label} className="rounded-lg border bg-white p-3">
            <p className="text-xs text-gray-500">{label}</p>
            <p className="mt-1 text-xl font-semibold">{count}</p>
          </div>
        ))}
      </div>

      {error && !open && (
        <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {notice && (
        <p className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-700">
          {notice}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search size={15} className="absolute left-3 top-2.5 text-gray-400" />
          <input
            className={input + " pl-9"}
            placeholder="Search templates..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <select className="rounded-md border px-3 text-sm"
          value={category} onChange={e => setCategory(e.target.value)}>
          <option value="all">All Categories</option>
          {categories.map(item =>
            <option key={item}>{item}</option>
          )}
        </select>

        <select className="rounded-md border px-3 text-sm"
          value={type} onChange={e => setType(e.target.value)}>
          <option value="all">All Types</option>
          <option value="custom">Custom</option>
          <option value="dynamic">Dynamic</option>
        </select>

        <select className="rounded-md border px-3 text-sm"
          value={status} onChange={e => setStatus(e.target.value)}>
          <option value="all">All Statuses</option>
          <option value="published">Published</option>
          <option value="unpublished">Unpublished</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-lg border bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-gray-50">
            <tr>
              {["Template", "Category", "Type", "Status", "Actions"].map(item =>
                <th key={item} className="whitespace-nowrap px-3 py-2 font-medium">
                  {item}
                </th>
              )}
            </tr>
          </thead>

          <tbody>
            {filtered.map(template => (
              <tr key={template._id} className="border-b last:border-0">
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className="h-7 w-1 rounded-full"
                      style={{ background: template.accentColor }} />
                    <div>
                      <div className="font-medium">{template.name}</div>
                      <div className="text-xs text-gray-500">{template.subject}</div>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-2">{template.category}</td>
                <td className="px-3 py-2 capitalize">{template.templateType}</td>
                <td className="px-3 py-2">
                  <span className={template.isActive
                    ? "rounded bg-emerald-50 px-2 py-1 text-xs text-emerald-700"
                    : "rounded bg-gray-100 px-2 py-1 text-xs text-gray-600"}>
                    {template.isActive ? "Published" : "Unpublished"}
                  </span>
                </td>
                <td className="px-3 py-2">
                  <div className="flex gap-1">
                    <button className={iconButton} title="Preview" aria-label="Preview"
                      onClick={() => setPreview(template)}>
                      <Eye size={14} />
                    </button>
                    <button className={iconButton} title="Edit" aria-label="Edit"
                      onClick={() => edit(template)}>
                      <Pencil size={14} />
                    </button>
                    <button className={iconButton} title="Duplicate" aria-label="Duplicate"
                      disabled={busy} onClick={() => duplicate(template)}>
                      <Copy size={14} />
                    </button>
                    <button className={iconButton}
                      title={template.isActive ? "Unpublish" : "Publish"}
                      aria-label={template.isActive ? "Unpublish" : "Publish"}
                      disabled={busy} onClick={() => changeStatus(template)}>
                      {template.isActive
                        ? <CircleOff size={14} />
                        : <CheckCircle size={14} className="text-emerald-600" />}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {!filtered.length && (
          <p className="p-8 text-center text-sm text-gray-500">
            {busy ? "Loading templates..." : "No matching templates."}
          </p>
        )}
      </div>

      <Dialog open={Boolean(preview)}
        onOpenChange={value => { if (!value) setPreview(null); }}>
        <DialogContent className="max-h-[94dvh] overflow-y-auto sm:max-w-3xl">
          <DialogTitle>{preview?.name}</DialogTitle>
          <DialogDescription>{preview?.subject}</DialogDescription>

          {preview && (
            <iframe
              title="Master template preview"
              sandbox=""
              referrerPolicy="no-referrer"
              srcDoc={previewHtml(preview.designBlocks)}
              className="h-[70vh] w-full rounded-lg border bg-white"
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={open}
        onOpenChange={value => { if (!busy) setOpen(value); }}>
        <DialogContent className="max-h-[94dvh] overflow-y-auto sm:max-w-6xl">
          <DialogTitle>
            {editing ? "Edit Master Template" : "Create Master Template"}
          </DialogTitle>
          <DialogDescription>
            Design a reusable template. Organizations supply their own images, links and products.
          </DialogDescription>

          {error && (
            <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          <div className="grid gap-3 md:grid-cols-2">
            <label className="space-y-1 text-sm">
              <span>Template Name</span>
              <input className={input} value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })} />
            </label>

            <label className="space-y-1 text-sm">
              <span>Email Subject</span>
              <input className={input} value={form.subject}
                onChange={e => setForm({ ...form, subject: e.target.value })} />
            </label>

            <label className="space-y-1 text-sm">
              <span>Category</span>
              <select className={input} value={form.category}
                onChange={e => setForm({ ...form, category: e.target.value })}>
                {categories.map(item => <option key={item}>{item}</option>)}
              </select>
            </label>

            <label className="space-y-1 text-sm">
              <span>Template Type</span>
              <select className={input} value={form.templateType}
                onChange={e => setForm({
                  ...form,
                  templateType: e.target.value as "custom" | "dynamic",
                })}>
                <option value="custom">Custom</option>
                <option value="dynamic">Dynamic</option>
              </select>
            </label>

            <label className="space-y-1 text-sm">
              <span>Description</span>
              <textarea className={input} value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })} />
            </label>

            <label className="space-y-1 text-sm">
              <span>Accent Colour</span>
              <input type="color" className="block h-10 w-20 rounded border"
                value={form.accentColor}
                onChange={e => setForm({
                  ...form,
                  accentColor: e.target.value,
                })} />
            </label>
          </div>

          <div className="flex flex-wrap gap-2 border-y py-3">
            {blockTypes.map(type => (
              <button key={type} className={secondary + " capitalize"}
                disabled={form.designBlocks.length >= 50}
                onClick={() => addBlock(type)}>
                <Plus size={13} /> {type.replaceAll("_", " ")}
              </button>
            ))}
          </div>

          <div className="grid items-start gap-4 lg:grid-cols-2">
            <div className="space-y-3">
              {form.designBlocks.map((block, index) => (
                <div key={block.id} className="space-y-3 rounded-lg border p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium capitalize">
                      {index + 1}. {block.type.replaceAll("_", " ")}
                    </span>
                    <div className="flex gap-1">
                      <button className={iconButton} title="Move up"
                        disabled={index === 0}
                        onClick={() => moveBlock(index, -1)}>
                        <ArrowUp size={14} />
                      </button>
                      <button className={iconButton} title="Move down"
                        disabled={index === form.designBlocks.length - 1}
                        onClick={() => moveBlock(index, 1)}>
                        <ArrowDown size={14} />
                      </button>
                      <button className={iconButton} title="Remove block"
                        onClick={() => setForm({
                          ...form,
                          designBlocks: form.designBlocks.filter(
                            item => item.id !== block.id
                          ),
                        })}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  {!["divider", "dynamic_collection"].includes(block.type) && (
                    <textarea
                      className={input}
                      placeholder="Enter content"
                      value={block.content}
                      onChange={e => updateBlock(block.id, {
                        content: e.target.value,
                      })}
                    />
                  )}

                  {["image", "product", "advanced_card"].includes(block.type) && (
                    <div className="space-y-2">
                      {block.image && (
                        <PreviewImage unoptimized width={0} height={0} style={{ width: "100%", height: "auto" }}
                          src={previewImageUrl(block.image)}
                          alt={block.content || "Sample photograph"}
                          className="max-h-44 w-full rounded-lg border bg-gray-50 object-contain"
                        />
                      )}

                      <label className="block space-y-1 text-xs">
                        Sample photograph
                        <select
                          className={input}
                          value={block.image}
                          onChange={e => updateBlock(block.id, {
                            image: e.target.value,
                          })}
                        >
                          <option value="">No photograph</option>
                          {MASTER_SAMPLE_IMAGES.map(url => (
                            <option key={url} value={url}>
                              {url.split("/").pop()
                                ?.replace(".jpg", "")
                                .replaceAll("-", " ")}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  )}

                  {block.type !== "divider" && (
                    <label className="flex items-center gap-2 text-xs">
                      Colour
                      <input type="color" value={block.color}
                        onChange={e => updateBlock(block.id, {
                          color: e.target.value,
                        })} />
                    </label>
                  )}

                  {block.type === "advanced_card" && block.advancedCard && (
                    <>
                      <textarea className={input}
                        placeholder="Card description"
                        value={block.advancedCard.description}
                        onChange={e => updateBlock(block.id, {
                          advancedCard: {
                            ...block.advancedCard!,
                            description: e.target.value,
                          },
                        })} />
                      <input className={input}
                        placeholder="Button text"
                        value={block.advancedCard.buttonText}
                        onChange={e => updateBlock(block.id, {
                          advancedCard: {
                            ...block.advancedCard!,
                            buttonText: e.target.value,
                          },
                        })} />
                      <select className={input}
                        value={block.advancedCard.imagePosition}
                        onChange={e => updateBlock(block.id, {
                          advancedCard: {
                            ...block.advancedCard!,
                            imagePosition: e.target.value as
                              "left" | "right" | "top" | "bottom",
                          },
                        })}>
                        {["left", "right", "top", "bottom"].map(item =>
                          <option key={item} value={item}>Image: {item}</option>
                        )}
                      </select>
                    </>
                  )}

                  {block.dynamicCollection && (
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-xs">
                        Product Count
                        <input type="number" min={1} max={24}
                          className={input}
                          value={block.dynamicCollection.productCount}
                          onChange={e => updateBlock(block.id, {
                            dynamicCollection: {
                              ...block.dynamicCollection!,
                              productCount: Number(e.target.value),
                            },
                          })} />
                      </label>

                      <label className="text-xs">
                        Products per Row
                        <select className={input}
                          value={block.dynamicCollection.columns}
                          onChange={e => updateBlock(block.id, {
                            dynamicCollection: {
                              ...block.dynamicCollection!,
                              columns: Number(e.target.value) as 1 | 2 | 3,
                            },
                          })}>
                          {[1, 2, 3].map(n => <option key={n}>{n}</option>)}
                        </select>
                      </label>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="sticky top-0 rounded-lg border bg-gray-100 p-2">
              <p className="mb-2 text-xs font-medium text-gray-500">
                LIVE PREVIEW
              </p>
              <iframe
                title="Live master template preview"
                sandbox=""
                referrerPolicy="no-referrer"
                srcDoc={previewHtml(form.designBlocks)}
                className="h-[60vh] w-full border bg-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t pt-3">
            <button className={secondary}
              disabled={busy} onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button className={primary}
              disabled={busy || !form.name.trim() ||
                !form.subject.trim() || !form.designBlocks.length}
              onClick={save}>
              {busy ? "Saving..." : "Save Master Template"}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

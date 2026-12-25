"use client";

import { useEffect, useMemo, useState } from "react";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import ToolSeoContent from "@/components/tools/tool-seo-content";
import { financeToolContentBatch2 } from "@/lib/tool-seo-data";
import { Plus, Trash2, Printer, RotateCcw, FileText } from "lucide-react";

type InvoiceItem = {
  id: number;
  description: string;
  hsn: string;
  quantity: number;
  rate: number;
  gstRate: number;
};

const GST_RATES = [0, 5, 12, 18, 28];

const initialItems: InvoiceItem[] = [
  {
    id: 1,
    description: "",
    hsn: "",
    quantity: 1,
    rate: 0,
    gstRate: 18,
  },
];

const currency = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(value);

export default function GSTInvoiceGenerator() {
  const [invoiceNumber, setInvoiceNumber] = useState("INV-001");
  const [invoiceDate, setInvoiceDate] = useState("");
  const [placeOfSupply, setPlaceOfSupply] = useState("");
  const [taxType, setTaxType] = useState<"intra" | "inter">("intra");
  const [invoiceTitle, setInvoiceTitle] = useState("TAX INVOICE");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setInvoiceDate(new Date().toISOString().slice(0, 10));
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  const [seller, setSeller] = useState({
    name: "",
    gstin: "",
    address: "",
    state: "",
    phone: "",
    email: "",
  });

  const [buyer, setBuyer] = useState({
    name: "",
    gstin: "",
    address: "",
    state: "",
    phone: "",
  });

  const [items, setItems] = useState<InvoiceItem[]>(initialItems);

  const totals = useMemo(() => {
    const taxable = items.reduce(
      (sum, item) => sum + item.quantity * item.rate,
      0,
    );

    const gst = items.reduce(
      (sum, item) => sum + (item.quantity * item.rate * item.gstRate) / 100,
      0,
    );

    return {
      taxable,
      gst,
      total: taxable + gst,
    };
  }, [items]);

  function updateItem(
    id: number,
    field: keyof InvoiceItem,
    value: string | number,
  ) {
    setItems((previous) =>
      previous.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    );
  }

  function addItem() {
    setItems((previous) => [
      ...previous,
      {
        id: Date.now(),
        description: "",
        hsn: "",
        quantity: 1,
        rate: 0,
        gstRate: 18,
      },
    ]);
  }

  function removeItem(id: number) {
    setItems((previous) =>
      previous.length > 1
        ? previous.filter((item) => item.id !== id)
        : previous,
    );
  }

  function resetInvoice() {
    setInvoiceNumber("INV-001");
    setInvoiceTitle("TAX INVOICE");
    setInvoiceDate(new Date().toISOString().slice(0, 10));
    setPlaceOfSupply("");
    setTaxType("intra");
    setSeller({
      name: "",
      gstin: "",
      address: "",
      state: "",
      phone: "",
      email: "",
    });
    setBuyer({
      name: "",
      gstin: "",
      address: "",
      state: "",
      phone: "",
    });
    setItems(initialItems);
  }

  const inputClass =
    "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";

  const labelClass = "mb-1.5 block text-xs font-semibold text-slate-600";

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="print:hidden">
        <SurelySendHeader />
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 print:hidden">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm text-emerald-600">
              <FileText size={17} />
              Tax Tools
            </div>
            <h1 className="text-3xl font-bold text-slate-900">
              GST Invoice Generator
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Create professional GST invoices with automatic tax calculations.
            </p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={resetInvoice}
              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              <RotateCcw size={16} />
              Reset
            </button>

            <button
              onClick={() => window.print()}
              className="flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <Printer size={16} />
              Print / PDF
            </button>
          </div>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-5">
          {/* Invoice form */}
          <div className="space-y-5 lg:col-span-3 print:hidden">
            {/* Invoice details */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-5 font-bold text-slate-900">Invoice Details</h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>Invoice Header / Title</label>
                  <input
                    className={inputClass}
                    value={invoiceTitle}
                    onChange={(e) => setInvoiceTitle(e.target.value)}
                    placeholder="TAX INVOICE"
                    maxLength={60}
                  />
                </div>

                <div>
                  <label className={labelClass}>Invoice Number</label>
                  <input
                    className={inputClass}
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                  />
                </div>

                <div>
                  <label className={labelClass}>Invoice Date</label>
                  <input
                    type="date"
                    className={inputClass}
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                  />
                </div>

                <div>
                  <label className={labelClass}>Place of Supply</label>
                  <input
                    className={inputClass}
                    value={placeOfSupply}
                    onChange={(e) => setPlaceOfSupply(e.target.value)}
                    placeholder="State name"
                  />
                </div>

                <div>
                  <label className={labelClass}>Transaction Type</label>
                  <select
                    className={inputClass}
                    value={taxType}
                    onChange={(e) =>
                      setTaxType(e.target.value as "intra" | "inter")
                    }
                  >
                    <option value="intra">Within State (CGST + SGST)</option>
                    <option value="inter">Interstate (IGST)</option>
                  </select>
                </div>
              </div>
            </section>

            {/* Seller */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-5 font-bold text-slate-900">Seller Details</h2>

              <div className="grid gap-4 sm:grid-cols-2">
                {(
                  [
                    ["name", "Business Name"],
                    ["gstin", "GSTIN"],
                    ["phone", "Mobile Number"],
                    ["email", "Email Address"],
                    ["state", "State"],
                  ] as const
                ).map(([field, title]) => (
                  <div key={field}>
                    <label className={labelClass}>{title}</label>
                    <input
                      className={inputClass}
                      value={seller[field]}
                      onChange={(e) =>
                        setSeller({ ...seller, [field]: e.target.value })
                      }
                      placeholder={title}
                    />
                  </div>
                ))}

                <div className="sm:col-span-2">
                  <label className={labelClass}>Business Address</label>
                  <textarea
                    className={inputClass}
                    rows={2}
                    value={seller.address}
                    onChange={(e) =>
                      setSeller({ ...seller, address: e.target.value })
                    }
                  />
                </div>
              </div>
            </section>

            {/* Buyer */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-5 font-bold text-slate-900">Buyer Details</h2>

              <div className="grid gap-4 sm:grid-cols-2">
                {(
                  [
                    ["name", "Buyer Name"],
                    ["gstin", "Buyer GSTIN"],
                    ["phone", "Mobile Number"],
                    ["state", "State"],
                  ] as const
                ).map(([field, title]) => (
                  <div key={field}>
                    <label className={labelClass}>{title}</label>
                    <input
                      className={inputClass}
                      value={buyer[field]}
                      onChange={(e) =>
                        setBuyer({ ...buyer, [field]: e.target.value })
                      }
                      placeholder={title}
                    />
                  </div>
                ))}

                <div className="sm:col-span-2">
                  <label className={labelClass}>Billing Address</label>
                  <textarea
                    className={inputClass}
                    rows={2}
                    value={buyer.address}
                    onChange={(e) =>
                      setBuyer({ ...buyer, address: e.target.value })
                    }
                  />
                </div>
              </div>
            </section>

            {/* Products */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="font-bold text-slate-900">
                  Products / Services
                </h2>

                <button
                  onClick={addItem}
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                >
                  <Plus size={15} />
                  Add Item
                </button>
              </div>

              <div className="space-y-4">
                {items.map((item, index) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 p-4"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-700">
                        Item {index + 1}
                      </span>

                      <button
                        onClick={() => removeItem(item.id)}
                        disabled={items.length === 1}
                        className="text-red-500 disabled:opacity-30"
                        aria-label="Remove item"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label className={labelClass}>Description</label>
                        <input
                          className={inputClass}
                          value={item.description}
                          onChange={(e) =>
                            updateItem(item.id, "description", e.target.value)
                          }
                          placeholder="Product or service name"
                        />
                      </div>

                      <div>
                        <label className={labelClass}>HSN / SAC</label>
                        <input
                          className={inputClass}
                          value={item.hsn}
                          onChange={(e) =>
                            updateItem(item.id, "hsn", e.target.value)
                          }
                          placeholder="HSN code"
                        />
                      </div>

                      <div>
                        <label className={labelClass}>Quantity</label>
                        <input
                          type="number"
                          min="0"
                          className={inputClass}
                          value={item.quantity}
                          onChange={(e) =>
                            updateItem(
                              item.id,
                              "quantity",
                              Math.max(0, Number(e.target.value)),
                            )
                          }
                        />
                      </div>

                      <div>
                        <label className={labelClass}>Rate (₹)</label>
                        <input
                          type="number"
                          min="0"
                          className={inputClass}
                          value={item.rate}
                          onChange={(e) =>
                            updateItem(
                              item.id,
                              "rate",
                              Math.max(0, Number(e.target.value)),
                            )
                          }
                        />
                      </div>

                      <div>
                        <label className={labelClass}>GST Rate</label>
                        <select
                          className={inputClass}
                          value={item.gstRate}
                          onChange={(e) =>
                            updateItem(
                              item.id,
                              "gstRate",
                              Number(e.target.value),
                            )
                          }
                        >
                          {GST_RATES.map((rate) => (
                            <option key={rate} value={rate}>
                              {rate}%
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-2 flex justify-between border-t border-slate-100 pt-3 text-sm">
                        <span className="text-slate-500">Taxable Amount</span>
                        <strong>{currency(item.quantity * item.rate)}</strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Invoice preview */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:sticky lg:top-6 lg:col-span-2 print:col-span-5 print:border-0 print:shadow-none">
            <div className="border-b border-slate-200 bg-slate-50 p-5 print:bg-white">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-emerald-600">
                    SurelySend
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-slate-900">
                    {invoiceTitle.trim() || "TAX INVOICE"}
                  </h2>
                </div>
                <FileText className="text-emerald-600" size={30} />
              </div>
            </div>

            <div className="space-y-5 p-5 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-slate-400">Invoice Number</p>
                  <p className="font-semibold">{invoiceNumber || "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Invoice Date</p>
                  <p className="font-semibold">{invoiceDate || "—"}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 border-y border-slate-100 py-4">
                <div className="min-w-0">
                  <p className="mb-2 font-bold text-slate-800">From</p>
                  <p className="break-words font-semibold">
                    {seller.name || "Seller Name"}
                  </p>
                  <p className="break-words text-xs text-slate-500">
                    {seller.address}
                  </p>
                  <p className="text-xs text-slate-500">
                    GSTIN: {seller.gstin || "—"}
                  </p>
                  <p className="text-xs text-slate-500">{seller.state}</p>
                </div>

                <div className="min-w-0">
                  <p className="mb-2 font-bold text-slate-800">Bill To</p>
                  <p className="break-words font-semibold">
                    {buyer.name || "Buyer Name"}
                  </p>
                  <p className="break-words text-xs text-slate-500">
                    {buyer.address}
                  </p>
                  <p className="text-xs text-slate-500">
                    GSTIN: {buyer.gstin || "—"}
                  </p>
                  <p className="text-xs text-slate-500">{buyer.state}</p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[350px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2">Item</th>
                      <th className="py-2 text-right">Qty</th>
                      <th className="py-2 text-right">Rate</th>
                      <th className="py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <tr key={item.id} className="border-b border-slate-100">
                        <td className="max-w-[110px] py-3">
                          <p className="break-words font-semibold">
                            {item.description || "Item"}
                          </p>
                          <p className="text-slate-400">
                            HSN: {item.hsn || "—"} · GST: {item.gstRate}%
                          </p>
                        </td>
                        <td className="py-3 text-right">{item.quantity}</td>
                        <td className="py-3 text-right">
                          {currency(item.rate)}
                        </td>
                        <td className="py-3 text-right font-semibold">
                          {currency(item.quantity * item.rate)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-2 border-t border-slate-200 pt-4">
                <div className="flex justify-between">
                  <span className="text-slate-500">Taxable Value</span>
                  <strong>{currency(totals.taxable)}</strong>
                </div>

                {taxType === "intra" ? (
                  <>
                    <div className="flex justify-between">
                      <span className="text-slate-500">CGST</span>
                      <strong>{currency(totals.gst / 2)}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">SGST</span>
                      <strong>{currency(totals.gst / 2)}</strong>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between">
                    <span className="text-slate-500">IGST</span>
                    <strong>{currency(totals.gst)}</strong>
                  </div>
                )}

                <div className="flex justify-between border-t border-slate-200 pt-3 text-base">
                  <strong>Grand Total</strong>
                  <strong className="text-emerald-700">
                    {currency(totals.total)}
                  </strong>
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 p-3 text-xs print:bg-white">
                <p className="font-semibold text-slate-700">Place of Supply</p>
                <p className="mt-1 text-slate-500">{placeOfSupply || "—"}</p>
                <p className="mt-3 text-slate-500">
                  Transaction:{" "}
                  {taxType === "intra" ? "Intra-state" : "Interstate"}
                </p>
              </div>

              <div className="border-t border-slate-200 pt-4 text-center text-xs text-slate-400">
                Thank you for your business.
              </div>
            </div>

            <div className="border-t border-slate-200 p-4 print:hidden">
              <button
                onClick={() => window.print()}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <Printer size={17} />
                Print / Save as PDF
              </button>
            </div>
          </section>
        </div>
      </div>

      <style jsx global>{`
        @media print {
          @page {
            size: A4;
            margin: 12mm;
          }

          body {
            background: white !important;
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }

          main {
            min-height: auto !important;
            background: white !important;
          }

          .print\\:hidden {
            display: none !important;
          }

          .print\\:col-span-5 {
            grid-column: span 5 / span 5 !important;
          }
        }
      `}</style>
      <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 print:hidden">
        <ToolSeoContent pageName="GST Invoice Generator" data={financeToolContentBatch2["gst-invoice-generator"]} />
      </div>
    </main>
  );
}

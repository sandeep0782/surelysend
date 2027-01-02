"use client";

import PreviewImage from "next/image";
import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { Loader2, QrCode, RefreshCw, Smartphone } from "lucide-react";

import {
  whatsAppQrApi,
  type QrConnection,
  type QrSession,
} from "@/lib/whatsapp-qr-api";

export default function QrConnectionPanel({
  organizationId,
}: {
  organizationId?: string;
}) {
  const [connections, setConnections] = useState<QrConnection[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [session, setSession] = useState<QrSession | null>(null);
  const [qrImage, setQrImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [recipient, setRecipient] = useState("");
  const [messageText, setMessageText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageCaption, setImageCaption] = useState("");
  const [sendingImage, setSendingImage] = useState(false);

  const loadConnections = useCallback((active: () => boolean = () => true) => {
    return whatsAppQrApi.list(organizationId).then((result: Awaited<ReturnType<typeof whatsAppQrApi.list>>) => {
      if (!active()) return;
      setConnections(result.connections);
      setSelectedId(previous => {
        if (
          previous &&
          result.connections.some(item => item._id === previous)
        ) {
          return previous;
        }

        const preferred = [...result.connections].sort((a, b) => {
          const score = (item: QrConnection) =>
            (item.status === "connected" ? 10 : 0) +
            (item.displayPhoneNumber?.trim() ? 1 : 0);

          return score(b) - score(a);
        })[0];

        return preferred?._id ?? null;
      });
    }).catch((err: unknown) => {
      if (active()) setError(err instanceof Error ? err.message : "Unable to load connections");
    });
  }, [organizationId]);

  const [qrScope, setQrScope] = useState<{ organizationId?: string } | null>(null);
  if (qrScope === null || qrScope.organizationId !== organizationId) {
    setQrScope({ organizationId });
    setConnections([]);
    setSelectedId(null);
    setSession(null);
    setQrImage(null);
    setSendResult("");
  }

  useEffect(() => {
    let active = true;
    void loadConnections(() => active);
    return () => { active = false; };
  }, [loadConnections]);

  const refreshStatus = useCallback((id: string, active: () => boolean = () => true) => {
    return whatsAppQrApi.status(id, organizationId).then(async (result: Awaited<ReturnType<typeof whatsAppQrApi.status>>) => {
      if (!active()) return;
      setSession(result.session);
      setConnections(previous =>
        previous.map(item =>
          item._id === id
            ? {
                ...item,
                status: result.session.status,
                displayPhoneNumber:
                  result.session.phone ||
                  item.displayPhoneNumber,
              }
            : item
        )
      );

      if (result.session.status === "connected") {
        setQrImage(null);
        return;
      }

      if (result.session.qrAvailable) {
        const qrResult = await whatsAppQrApi.qr(id, organizationId);
        const image = await QRCode.toDataURL(qrResult.qr, {
          width: 300,
          margin: 2,
        });
        if (active()) setQrImage(image);
      } else {
        setQrImage(null);
      }
    }).catch((err: unknown) => {
      if (active()) setError(err instanceof Error ? err.message : "Unable to refresh status");
    });
  }, [organizationId]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    void refreshStatus(selectedId, () => active);
    const interval = setInterval(() => {
      void refreshStatus(selectedId, () => active);
    }, 5000);
    return () => { active = false; clearInterval(interval); };
  }, [selectedId, refreshStatus]);

  async function createConnection() {
    setLoading(true);
    setError("");

    try {
      const result = await whatsAppQrApi.create("Primary WhatsApp QR", organizationId);
      await loadConnections();
      setSelectedId(result.connection._id);
      setSession(null);
      setQrImage(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create connection");
    } finally {
      setLoading(false);
    }
  }

  async function startConnection(id: string) {
    setLoading(true);
    setError("");
    setSelectedId(id);
    setQrImage(null);
    setSession(null);

    try {
      await whatsAppQrApi.start(id, organizationId);
      await refreshStatus(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to start connection");
    } finally {
      setLoading(false);
    }
  }

  async function sendTestMessage() {
    if (!selectedId || session?.status !== "connected") {
      setError("Select a connected WhatsApp QR account.");
      return;
    }

    if (!/^[1-9][0-9]{7,14}$/.test(recipient) || !messageText.trim()) {
      setError("Enter a valid international phone number and message.");
      return;
    }

    setSending(true);
    setError("");
    setSendResult("");

    try {
      const result = await whatsAppQrApi.sendTest(
        selectedId,
        recipient,
        messageText.trim(),
        organizationId,
      );

      if (!result.success) {
        throw new Error("Message was not accepted.");
      }

      setSendResult(
        `Message submitted to ${result.recipient}. Status: ${result.status}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to send message.");
    } finally {
      setSending(false);
    }
  }

  async function sendImageMessage() {
    if (!selectedId || session?.status !== "connected") {
      setError("Select a connected WhatsApp account.");
      return;
    }

    if (!/^[1-9][0-9]{7,14}$/.test(recipient)) {
      setError("Enter a valid recipient number with country code.");
      return;
    }

    try {
      const url = new URL(imageUrl.trim());
      if (url.protocol !== "https:") {
        throw new Error("Only HTTPS image links are supported.");
      }
    } catch {
      setError("Enter a valid public HTTPS image URL.");
      return;
    }

    setSendingImage(true);
    setError("");
    setSendResult("");

    try {
      const result = await whatsAppQrApi.sendImage(
        selectedId,
        recipient,
        imageUrl.trim(),
        imageCaption.trim(),
        organizationId,
      );

      if (!result.success) {
        throw new Error("Image message was not accepted.");
      }

      setSendResult(
        `Image submitted to ${result.recipient}. Status: ${result.status}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to send image.");
    } finally {
      setSendingImage(false);
    }
  }

  return (
    <div className="space-y-5 rounded-xl border border-gray-200 bg-white p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            WhatsApp QR Connection
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Link WhatsApp using Linked Devices.
          </p>
        </div>

        {connections.length === 0 && (
          <button
            onClick={createConnection}
            disabled={loading}
            className="rounded-lg bg-[#00BF83] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            Connect WhatsApp
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {connections
        .filter(connection => connection._id === selectedId)
        .map((connection) => (
        <div
          key={connection._id}
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 p-4"
        >
          <div className="flex items-center gap-3">
            <Smartphone className="size-5 text-gray-500" />
            <div>
              <p className="font-medium">{connection.name}</p>
              {(() => {
                const currentSession =
                  selectedId === connection._id ? session : null;
                const status = currentSession?.status ?? connection.status;
                const phone = currentSession?.phone ??
                  connection.displayPhoneNumber ?? "";
                const connected = status === "connected";
                const numberSaved = Boolean(
                  connection.displayPhoneNumber?.trim()
                );
                const ready = connected && numberSaved;

                return (
                  <div className="mt-1 space-y-1 text-sm">
                    <p className="text-gray-600">
                      Number: {phone || "Not detected"}
                    </p>
                    <p className={ready ? "text-green-700" : "text-amber-700"}>
                      Setup: {ready ? "Ready" : "Pending"}
                    </p>
                    <p>{connected ? "✓" : "○"} QR connected</p>
                    <p>{numberSaved ? "✓" : "○"} Number saved</p>
                  </div>
                );
              })()}
            </div>
          </div>

          {(session?.status ?? connection.status) !== "connected" && (
            <button
              onClick={() => void startConnection(connection._id)}
              disabled={loading}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium disabled:opacity-50"
            >
              Connect WhatsApp
            </button>
          )}
        </div>
      ))}

      {selectedId && (
        <div className="rounded-xl border border-gray-200 bg-gray-50 p-6 text-center">
          {session?.status === "connected" ? (
            <div className="space-y-2">
              <p className="font-semibold text-green-700">
                WhatsApp Connected
              </p>
              <p className="text-sm text-gray-600">
                {session.phone || "Phone number connected"}
              </p>
            </div>
          ) : qrImage ? (
            <div className="space-y-4">
              <PreviewImage unoptimized width={300} height={300}
                src={qrImage}
                alt="WhatsApp linking QR code"
                className="mx-auto h-[300px] w-[300px]"
              />
              <p className="text-sm text-gray-600">
                Open WhatsApp → Linked Devices → Link a Device
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              {loading ? (
                <Loader2 className="size-8 animate-spin text-gray-500" />
              ) : (
                <QrCode className="size-8 text-gray-400" />
              )}
              <p className="text-sm text-gray-600">
                {session?.status === "connecting"
                  ? "Waiting for WhatsApp QR code..."
                  : "Select Connect WhatsApp to begin."}
              </p>
            </div>
          )}

          {session?.status === "connected" && (
            <div className="mt-6 space-y-4 rounded-lg border bg-white p-4 text-left">
              <h3 className="font-semibold">Send Test Message</h3>

              <input
                type="tel"
                placeholder="Recipient with country code, e.g. 919876543210"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                className="w-full rounded-lg border p-3"
              />

              <textarea
                placeholder="Enter your WhatsApp message"
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                maxLength={4096}
                rows={4}
                className="w-full rounded-lg border p-3"
              />

              <button
                type="button"
                onClick={() => void sendTestMessage()}
                disabled={sending || !recipient || !messageText.trim()}
                className="rounded-lg bg-[#00BF83] px-5 py-3 font-medium text-white disabled:opacity-50"
              >
                {sending ? "Sending..." : "Send Test Message"}
              </button>

              <div className="mt-5 space-y-3 border-t pt-5">
                <h3 className="font-semibold">Send Image from URL</h3>

                <input
                  type="url"
                  placeholder="https://example.com/product-image.jpg"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  className="w-full rounded-lg border p-3"
                />

                <textarea
                  placeholder="Image caption (optional)"
                  value={imageCaption}
                  onChange={(e) => setImageCaption(e.target.value)}
                  maxLength={4096}
                  rows={3}
                  className="w-full rounded-lg border p-3"
                />

                <button
                  type="button"
                  onClick={() => void sendImageMessage()}
                  disabled={sendingImage || sending || !recipient || !imageUrl.trim()}
                  className="rounded-lg bg-[#00BF83] px-5 py-3 font-medium text-white disabled:opacity-50"
                >
                  {sendingImage ? "Sending Image..." : "Send Image"}
                </button>
              </div>

              {sendResult && (
                <p role="status" className="text-sm text-green-700">
                  {sendResult}
                </p>
              )}
            </div>
          )}

          <button
            onClick={() => void refreshStatus(selectedId)}
            className="mt-4 inline-flex items-center gap-2 text-sm text-gray-600"
          >
            <RefreshCw className="size-4" />
            Refresh Status
          </button>
        </div>
      )}
    </div>
  );
}

"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  MessageCircle,
  Search,
  Send,
  RefreshCw,
  Check,
  CheckCheck,
  Clock,
  AlertCircle,
} from "lucide-react";

import { getApprovedWhatsAppTemplates, type ApprovedWhatsAppTemplate, type WhatsAppAccount } from "@/lib/whatsapp-account-api";
import TemplateComposer from "./TemplateComposer";

import {
  type InboxConversation,
  type InboxMessage,
} from "@/lib/whatsapp-inbox-api";
import { organizationInboxApi as inboxApi } from "@/lib/organization-inbox-api";

function getError(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong";
}

function timeLabel(value?: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function messagePreview(message?: InboxMessage): string {
  if (!message) return "No messages";
  return (
    message.textBody ||
    (message.templateName ? "Template sent" : "") ||
    `[${message.messageType || "Message"}]`
  );
}

export default function WhatsAppInboxPage() {
  const [accounts, setAccounts] = useState<WhatsAppAccount[]>([]);
  const [accountId, setAccountId] = useState("");
  const [conversations, setConversations] = useState<InboxConversation[]>([]);
  const [selectedContact, setSelectedContact] = useState("");
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [canSend, setCanSend] = useState(false);
  const [templateCatalog, setTemplateCatalog] = useState<{ account: string; items: ApprovedWhatsAppTemplate[] }>({ account: "", items: [] });
  const [templateOpen, setTemplateOpen] = useState(false);
  const [clock, setClock] = useState(Date.now);

  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  // Fetch current approved definitions once per sender, not on every poll.
  // Reset view state before committing a render for changed request inputs.
  const resetInputs2 = [accountId];
  const [previousResetInputs2, setPreviousResetInputs2] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs2 === null || resetInputs2.some((value, index) => !Object.is(value, previousResetInputs2[index]))) {
    setPreviousResetInputs2(resetInputs2);
    setTemplateCatalog({ account: "", items: [] });
  }
  useEffect(() => {
    let active = true;

    if (accountId) getApprovedWhatsAppTemplates(accountId)
      .then(data => { if (active) setTemplateCatalog({ account: accountId, items: data.templates || [] }); })
      .catch(() => {});
    return () => { active = false; };
  }, [accountId]);

  function templatePreview(message: InboxMessage) {
    if (message.textBody || !message.templateName || templateCatalog.account !== accountId) return "";
    const found = templateCatalog.items.find(t =>
      t.name === message.templateName && t.language === message.templateLanguage);
    return found?.components.filter(c => ["HEADER", "BODY", "FOOTER"].includes(c.type))
      .map(c => c.text || (c.format === "IMAGE" ? "[Image header]" : ""))
      .filter(Boolean).join("\n\n") || "";
  }

  useEffect(() => {
    fetch("/api/proxy/auth/me", {
      credentials: "include",
      cache: "no-store",
    })
      .then((response) => response.json())
      .then((data) => {
        setCanSend(
          ["organization-admin", "campaign-manager"].includes(data.user?.role)
        );
      })
      .catch(() => setCanSend(false));
  }, []);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const endRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef("");
  const accountRef = useRef("");

  useEffect(() => {
    selectedRef.current = selectedContact;
    accountRef.current = accountId;
  }, [selectedContact, accountId]);

  useEffect(() => {
    let active = true;

    inboxApi.accounts()
      .then((data) => {
        if (!active) return;
        setAccounts(data.accounts || []);
        const connected = (data.accounts || []).find(
          (account) => account.status === "connected" && account.isActive,
        );
        setAccountId(connected?._id || data.accounts?.[0]?._id || "");
      })
      .catch((err) => {
        if (active) setError(getError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const loadConversations = useCallback(
    (id: string, silent = false) => {
      if (!id) return Promise.resolve();
      return inboxApi.conversations(id).then((data: Awaited<ReturnType<typeof inboxApi.conversations>>) => {
        if (accountRef.current !== id) return;
        setConversations(data.conversations || []);
        setError("");
      }).catch((err: unknown) => {
        if (accountRef.current === id) setError(getError(err));
      }).finally(() => {
        if (!silent && accountRef.current === id) setLoading(false);
      });
    }, [],
  );

  const loadMessages = useCallback(
    (id: string, contact: string, silent = false) => {
      if (!id || !contact) return Promise.resolve();
      return inboxApi.messages(id, contact).then(async (data: Awaited<ReturnType<typeof inboxApi.messages>>) => {
        if (accountRef.current !== id || selectedRef.current !== contact) return;
        setMessages(data.messages || []);
        setClock(Date.now());
        if (!silent) setError("");
        if (canSend && document.visibilityState === "visible" &&
            (data.messages || []).some(m => m.direction === "incoming" && !m.agentReadAt)) {
          await inboxApi.markRead(id, contact);
          void loadConversations(id, true);
        }

      }).catch((err: unknown) => {
        if (accountRef.current === id && selectedRef.current === contact) setError(getError(err));
      }).finally(() => {
        if (!silent && accountRef.current === id && selectedRef.current === contact) setLoadingMessages(false);
      });
    }, [canSend, loadConversations],
  );

  // Reset view state before committing a render for changed request inputs.
  const resetInputs6 = [accountId];
  const [previousResetInputs6, setPreviousResetInputs6] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs6 === null || resetInputs6.some((value, index) => !Object.is(value, previousResetInputs6[index]))) {
    setPreviousResetInputs6(resetInputs6);
    if (accountId) setLoading(true);
    setConversations([]);
    setSelectedContact("");
    setMessages([]);
    setDraft("");
    setNotice("");
  }
  useEffect(() => {
    accountRef.current = accountId;

    if (!accountId) return;

    void loadConversations(accountId);

    const interval = setInterval(() => {
      void loadConversations(accountId, true);
    }, 10000);

    return () => clearInterval(interval);
  }, [accountId, loadConversations]);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs7 = [accountId, selectedContact, canSend];
  const [previousResetInputs7, setPreviousResetInputs7] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs7 === null || resetInputs7.some((value, index) => !Object.is(value, previousResetInputs7[index]))) {
    setPreviousResetInputs7(resetInputs7);
    setLoadingMessages(Boolean(accountId && selectedContact));
    setMessages([]);
    setDraft("");
    setNotice("");
    setTemplateOpen(false);
  }
  useEffect(() => {
    selectedRef.current = selectedContact;

    if (!accountId || !selectedContact) return;

    void loadMessages(accountId, selectedContact);

    const interval = setInterval(() => {
      void loadMessages(accountId, selectedContact, true);
    }, 5000);

    return () => clearInterval(interval);
  }, [
    accountId,
    selectedContact,
    canSend,
    loadMessages,
    loadConversations,
  ]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, selectedContact]);

  const filtered = useMemo(
    () =>
      conversations.filter((conversation) =>
        conversation.contactWaId.includes(search.trim().replace(/^\+/, "")) ||
        (conversation.contactName || "").toLowerCase().includes(search.trim().toLowerCase()),
      ),
    [conversations, search],
  );

  const selectedAccount = accounts.find(
    (account) => account._id === accountId,
  );

  const latestFromList = Date.parse(conversations.find(item =>
    item.contactWaId === selectedContact)?.latestInboundAt || "");
  const lastInbound = messages
    .filter(
      (message) =>
        message.direction === "incoming" && message.receivedAt,
    )
    .reduce<number>((latest, message) => {
      const timestamp = new Date(message.receivedAt!).getTime();
      return Number.isFinite(timestamp)
        ? Math.max(latest, timestamp)
        : latest;
    }, Number.isFinite(latestFromList) ? latestFromList : 0);

  const windowOpen =
    lastInbound > 0 &&
    lastInbound <= clock &&
    clock - lastInbound < 23 * 60 * 60 * 1000 + 58 * 60 * 1000;

  const canReply =
    canSend &&
    !!selectedContact &&
    !!selectedAccount &&
    selectedAccount.status === "connected" &&
    windowOpen &&
    !sending;

  const replyDisabledReason = !canSend
    ? "Your account does not have reply permission."
    : !selectedAccount
      ? "No WhatsApp account selected."
      : selectedAccount.status !== "connected"
        ? "WhatsApp account is not connected."
        : !lastInbound
          ? "No incoming customer message with a valid receivedAt timestamp."
          : !windowOpen
            ? "The 24-hour customer-service window is closed."
            : sending
              ? "Sending reply..."
              : "";

  async function sendReply() {
    const text = draft.trim();

    if (!canReply || !text || text.length > 4096) return;

    setSending(true);
    setError("");
    setNotice("");

    try {
      await inboxApi.reply(accountId, selectedContact, text);
      if (accountRef.current === accountId && selectedRef.current === selectedContact) setDraft("");
      await Promise.all([
        loadMessages(accountId, selectedContact, true),
        loadConversations(accountId, true),
      ]);
      if (accountRef.current === accountId && selectedRef.current === selectedContact) setNotice("");
    } catch (err) {
      setError(getError(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-[calc(100vh-8rem)] min-h-[550px] flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">WhatsApp Inbox</h1>
          <p className="text-sm text-muted-foreground">
            Manage customer conversations in SurelySend
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="WhatsApp account"
            value={accountId}
            onChange={(event) => setAccountId(event.target.value)}
            disabled={sending}
            className="max-w-[250px] rounded-md border bg-background px-3 py-2 text-sm"
          >
            {accounts.length === 0 && (
              <option value="">No WhatsApp accounts</option>
            )}
            {accounts.map((account) => (
              <option key={account._id} value={account._id}>
                {account.name} ({account.displayPhoneNumber})
              </option>
            ))}
          </select>

          <button
            type="button"
            aria-label="Refresh conversations"
            title="Refresh"
            onClick={() => {
              if (accountId) setLoading(true);
              void loadConversations(accountId);
              if (selectedContact) {
                setLoadingMessages(true);
                void loadMessages(accountId, selectedContact);
              }
            }}
            className="rounded-md border p-2 hover:bg-muted"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {notice && (
        <div role="status" className="rounded-md border p-2 text-sm">
          {notice}
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden rounded-xl border bg-background md:grid-cols-[310px_minmax(0,1fr)]">
        <aside className="flex min-h-0 flex-col border-b md:border-b-0 md:border-r">
          <div className="border-b p-3">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search phone number"
                className="w-full rounded-lg border bg-background py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading && (
              <p className="p-5 text-sm text-muted-foreground">
                Loading conversations...
              </p>
            )}

            {!loading && filtered.length === 0 && (
              <p className="p-5 text-sm text-muted-foreground">
                Customer replies will appear here. Outgoing-only campaigns remain in campaign reports.
              </p>
            )}

            {filtered.map((conversation) => (
              <button
                key={conversation.contactWaId}
                type="button"
                onClick={() =>
                  setSelectedContact(conversation.contactWaId)
                }
                disabled={sending}
                className={`flex w-full items-start gap-3 border-b p-4 text-left hover:bg-muted/60 ${
                  selectedContact === conversation.contactWaId
                    ? "bg-green-50 dark:bg-green-950/30"
                    : ""
                }`}
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
                  <MessageCircle className="h-5 w-5" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">
                      {conversation.contactName || `+${conversation.contactWaId}`}
                    </span>
                    {conversation.unreadCount > 0 && (
                      <span className="rounded-full bg-green-600 px-2 py-0.5 text-xs text-white">
                        {conversation.unreadCount}
                      </span>
                    )}
                  </div>

                  <p className="truncate text-xs text-muted-foreground">
                    {messagePreview(conversation.lastMessage)}
                  </p>

                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {timeLabel(conversation.lastMessage?.createdAt)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </aside>

        <section className="flex min-h-0 flex-col">
          {!selectedContact ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center text-muted-foreground">
              <MessageCircle className="h-12 w-12 text-green-600" />
              <h2 className="text-lg font-medium text-foreground">
                Select a conversation
              </h2>
              <p className="text-sm">
                Choose a customer from the list to view messages.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between border-b px-5 py-4">
                <div>
                  <h2 className="font-semibold">
                    {conversations.find(item => item.contactWaId === selectedContact)?.contactName || `+${selectedContact}`}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    +{selectedContact} · {selectedAccount?.displayPhoneNumber || "WhatsApp"}
                  </p>
                </div>

                <span className={`flex items-center gap-1 text-xs ${
                  windowOpen ? "text-green-600" : "text-amber-600"
                }`}>
                  <Clock className="h-4 w-4" />
                  {windowOpen ? "Reply window open" : "Template required"}
                </span>
              </div>

              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-[#f6f7f5] p-5 dark:bg-zinc-950">
                {loadingMessages && (
                  <p className="text-center text-sm text-muted-foreground">
                    Loading messages...
                  </p>
                )}

                {messages.map((message) => {
                  const outgoing = message.direction === "outgoing";
                  const historical = templatePreview(message);

                  // Hide historical templates without original message content.
                  if (outgoing && message.templateName && !message.textBody?.trim()) {
                    return null;
                  }

                  return (
                    <div
                      key={message._id}
                      className={`flex ${
                        outgoing ? "justify-end" : "justify-start"
                      }`}
                    >
                      <div className={`max-w-[80%] rounded-xl px-4 py-3 shadow-sm ${
                        outgoing
                          ? "bg-[#dcf8c6] text-zinc-900"
                          : "bg-white text-zinc-900"
                      }`}>
                        <p className="whitespace-pre-wrap break-words text-sm">
                          {historical || messagePreview(message)}
                        </p>
                        {!message.textBody && message.templateName && (
                          <p className="mt-1 text-[10px] text-zinc-500">
                            {historical ? "Current template preview · original not recorded" : "Original template text was not recorded"}
                          </p>
                        )}
                        <div className="mt-1 flex items-center justify-end gap-1.5 text-[10px] text-zinc-500">
                          {timeLabel(message.receivedAt || message.createdAt)}
                          {outgoing && (
                            <span title={message.status || "pending"} aria-label={message.status || "pending"}>
                              {message.status === "failed" ? <AlertCircle className="h-3.5 w-3.5 text-red-600" /> :
                                message.status === "read" || message.status === "delivered" ? <CheckCheck className={"h-3.5 w-3.5 " + (message.status === "read" ? "text-sky-600" : "")} /> :
                                message.status === "sent" ? <Check className="h-3.5 w-3.5" /> :
                                <Clock className="h-3 w-3" />}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>

              {!windowOpen && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-amber-50 px-4 py-2 text-xs text-amber-800">
                  <span>Reply window closed. Send an approved template; wait for the customer to reply.</span>
                  {canSend && selectedAccount?.status === "connected" && (
                    <button type="button" onClick={() => setTemplateOpen(v => !v)}
                      className="rounded-md border bg-white px-3 py-1.5 font-medium">
                      {templateOpen ? "Cancel" : "Send template"}
                    </button>
                  )}
                </div>
              )}
              {!windowOpen && templateOpen && canSend && selectedAccount?.status === "connected" && (
                <div className="max-h-[40vh] overflow-auto border-t p-3">
                  <TemplateComposer key={accountId + selectedContact} accountId={accountId} contact={selectedContact}
                    onSent={async () => {
                      setTemplateOpen(false);
                      await Promise.all([loadMessages(accountId, selectedContact, true), loadConversations(accountId, true)]);
                    }} />
                </div>
              )}

              <div className="border-t p-3">
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void sendReply();
                  }}
                  className="flex items-end gap-3"
                >
                  <textarea
                    title={replyDisabledReason || "Reply to customer"}
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder={
                      windowOpen
                        ? "Type a WhatsApp reply..."
                        : "Free-form replies unavailable"
                    }
                    disabled={!canReply}
                    maxLength={4096}
                    rows={2}
                    className="min-h-[48px] flex-1 resize-none rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-green-500 disabled:opacity-60"
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        void sendReply();
                      }
                    }}
                  />

                  <button
                    type="submit"
                    disabled={!canReply || !draft.trim()}
                    className="flex h-11 items-center gap-2 rounded-lg bg-green-600 px-4 text-sm font-medium text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    {sending ? "Sending..." : "Send"}
                  </button>
                </form>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

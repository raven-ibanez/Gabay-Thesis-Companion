"use client";

import { FormEvent, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  Check,
  CheckCheck,
  ChevronRight,
  Inbox,
  LayoutGrid,
  LogOut,
  Menu,
  PenSquare,
  Reply,
  Send,
  Trash2,
  UserCircle2,
  X,
} from "lucide-react";
import { getRoleHomePath, useAuth } from "@/hooks/useAuth";
import { usePortalStore } from "@/lib/portal-store";
import { PREVIEW_ALL_USERS } from "@/lib/preview-portal-data";

interface TopbarProps {
  breadcrumb: string;
  title: string;
  rightSlot?: React.ReactNode;
  onOpenMobileNav?: () => void;
}

export function Topbar({
  breadcrumb,
  title,
  rightSlot,
  onOpenMobileNav,
}: TopbarProps) {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const {
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    removeNotification,
    removeNotifications,
    removeAllNotifications,
    inboxMessages,
    sendInboxMessage,
    markInboxRead,
    markAllInboxRead,
    removeInboxMessage,
    removeInboxMessages,
    removeAllInboxMessages,
  } = usePortalStore();

  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);

  const [selectedNotifIds, setSelectedNotifIds] = useState<string[]>([]);
  const [selectedInboxIds, setSelectedInboxIds] = useState<string[]>([]);
  const [inboxFilter, setInboxFilter] = useState<"received" | "sent">("received");

  // Compose Inbox Message Modal
  const [composeOpen, setComposeOpen] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState<string>(
    PREVIEW_ALL_USERS[0]?.email ?? ""
  );
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");
  const [inboxToast, setInboxToast] = useState<string | null>(null);

  const homeHref = user ? getRoleHomePath(user.role) : "/login";

  const roleNotifications = useMemo(() => {
    if (!user) return notifications;
    return notifications.filter((n) => n.targetRoles.includes(user.role));
  }, [notifications, user]);

  const unreadNotifCount = useMemo(
    () => roleNotifications.filter((n) => !n.read).length,
    [roleNotifications]
  );

  const receivedMessages = useMemo(() => {
    if (!user) return inboxMessages;
    return inboxMessages.filter(
      (m) => m.recipientEmail === user.email || m.recipientRole === user.role
    );
  }, [inboxMessages, user]);

  const sentMessages = useMemo(() => {
    if (!user) return [];
    return inboxMessages.filter(
      (m) => m.senderEmail === user.email || m.senderId === user.id
    );
  }, [inboxMessages, user]);

  const visibleInbox = inboxFilter === "received" ? receivedMessages : sentMessages;
  const unreadInboxCount = useMemo(
    () => receivedMessages.filter((m) => !m.read).length,
    [receivedMessages]
  );

  const allNotifSelected =
    roleNotifications.length > 0 &&
    roleNotifications.every((n) => selectedNotifIds.includes(n.id));

  const allInboxSelected =
    visibleInbox.length > 0 &&
    visibleInbox.every((m) => selectedInboxIds.includes(m.id));

  const availableRecipients = useMemo(() => {
    if (!user) return PREVIEW_ALL_USERS;
    return PREVIEW_ALL_USERS.filter((u) => u.email !== user.email);
  }, [user]);

  const openCompose = (preselectEmail?: string, preselectSubject?: string) => {
    setRecipientEmail(
      preselectEmail || availableRecipients[0]?.email || PREVIEW_ALL_USERS[0].email
    );
    setComposeSubject(preselectSubject || "");
    setComposeBody("");
    setComposeOpen(true);
    setInboxOpen(false);
  };

  const handleSendMessage = (e: FormEvent) => {
    e.preventDefault();
    if (!user || !composeSubject.trim() || !composeBody.trim()) return;
    const recipient =
      PREVIEW_ALL_USERS.find((u) => u.email === recipientEmail) ??
      availableRecipients[0];
    if (!recipient) return;

    sendInboxMessage({
      sender: user,
      recipient,
      subject: composeSubject,
      body: composeBody,
    });
    setComposeOpen(false);
    setInboxToast(`Message sent to ${recipient.full_name} (${recipient.email}).`);
    setTimeout(() => setInboxToast(null), 3500);
  };

  return (
    <header className="mb-6">
      {inboxToast && (
        <div className="mb-3 flex items-center justify-between rounded-lg border border-gabay-cyan/40 bg-[#E0F7FE] px-4 py-2 text-xs font-medium text-[#0369A1]">
          <span>{inboxToast}</span>
          <button
            type="button"
            onClick={() => setInboxToast(null)}
            className="font-bold hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top Breadcrumb + Floating Black Pill Toolbar Row */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          {onOpenMobileNav && (
            <button
              type="button"
              onClick={onOpenMobileNav}
              className="rounded-lg border border-gabay-border bg-white p-1.5 text-neutral-700 hover:bg-neutral-50 md:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs text-neutral-500"
          >
            <Link href={homeHref} className="hover:text-black">
              Gabay
            </Link>
            <ChevronRight className="h-3 w-3 text-neutral-400" />
            <span className="font-medium text-neutral-600">{breadcrumb}</span>
          </nav>
        </div>

        {/* Signature Floating Pure-Black Pill Toolbar */}
        <div className="relative flex items-center gap-3">
          <div className="flex items-center gap-4 rounded-full bg-gabay-black px-5 py-2.5 text-white shadow-pill">
            <Link
              href={homeHref}
              title="Dashboard Overview"
              className="text-white/90 transition hover:text-gabay-cyan"
            >
              <LayoutGrid className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => {
                setInboxOpen((v) => !v);
                setNotifOpen(false);
                setMenuOpen(false);
              }}
              title="Inbox & Compose Message"
              className="relative text-white/90 transition hover:text-gabay-cyan"
            >
              <Inbox className="h-4 w-4" />
              {unreadInboxCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-gabay-cyan px-1 text-[9px] font-bold text-black">
                  {unreadInboxCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setNotifOpen((v) => !v);
                setInboxOpen(false);
                setMenuOpen(false);
              }}
              title="Notifications"
              className="relative text-white/90 transition hover:text-gabay-cyan"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-gabay-cyan px-1 text-[9px] font-bold text-black">
                  {unreadNotifCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen((v) => !v);
                setNotifOpen(false);
                setInboxOpen(false);
              }}
              title="Account & Session"
              className="text-white/90 transition hover:text-gabay-cyan"
            >
              <UserCircle2 className="h-4 w-4" />
            </button>
          </div>

          {/* Inbox Popover (Same read/remove/checkbox logic as Notifications + Compose) */}
          {inboxOpen && (
            <div className="absolute right-0 top-12 z-40 w-[390px] rounded-card border border-gabay-border bg-white p-4 shadow-card-md">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Inbox ({visibleInbox.length})
                </p>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => openCompose()}
                    className="inline-flex items-center gap-1 rounded-lg bg-gabay-black px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-neutral-800"
                  >
                    <PenSquare className="h-3 w-3" />
                    Compose
                  </button>
                  {receivedMessages.length > 0 && inboxFilter === "received" && (
                    <button
                      type="button"
                      onClick={() => markAllInboxRead(user)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-gabay-link hover:underline"
                    >
                      <CheckCheck className="h-3 w-3" />
                      Mark all read
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-2.5 flex items-center gap-1.5 border-b border-gabay-border pb-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    setInboxFilter("received");
                    setSelectedInboxIds([]);
                  }}
                  className={`rounded-full px-2.5 py-1 font-semibold ${
                    inboxFilter === "received"
                      ? "bg-gabay-black text-white"
                      : "bg-gabay-card-muted text-neutral-600"
                  }`}
                >
                  Received ({receivedMessages.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInboxFilter("sent");
                    setSelectedInboxIds([]);
                  }}
                  className={`rounded-full px-2.5 py-1 font-semibold ${
                    inboxFilter === "sent"
                      ? "bg-gabay-black text-white"
                      : "bg-gabay-card-muted text-neutral-600"
                  }`}
                >
                  Sent ({sentMessages.length})
                </button>
              </div>

              {visibleInbox.length > 0 && (
                <div className="mt-2 flex items-center justify-between border-b border-gabay-border pb-2 text-[11px]">
                  <label className="flex cursor-pointer items-center gap-1.5 font-medium text-neutral-600">
                    <input
                      type="checkbox"
                      checked={allInboxSelected}
                      onChange={() =>
                        setSelectedInboxIds(
                          allInboxSelected ? [] : visibleInbox.map((m) => m.id)
                        )
                      }
                      className="h-3.5 w-3.5 rounded border-neutral-300 accent-gabay-black"
                    />
                    Select all
                  </label>
                  <div className="flex items-center gap-2">
                    {selectedInboxIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          removeInboxMessages(selectedInboxIds);
                          setSelectedInboxIds([]);
                        }}
                        className="font-semibold text-gabay-status-returned hover:underline"
                      >
                        Remove selected ({selectedInboxIds.length})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        removeAllInboxMessages(user);
                        setSelectedInboxIds([]);
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-gabay-status-returned hover:underline"
                    >
                      <Trash2 className="h-3 w-3" />
                      Remove all
                    </button>
                  </div>
                </div>
              )}

              {visibleInbox.length === 0 ? (
                <p className="mt-3 rounded-lg bg-gabay-canvas p-4 text-center text-xs text-neutral-500">
                  No messages in {inboxFilter}.
                </p>
              ) : (
                <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-0.5 text-xs">
                  {visibleInbox.map((msg) => {
                    const checked = selectedInboxIds.includes(msg.id);
                    const isSent = inboxFilter === "sent";
                    return (
                      <li
                        key={msg.id}
                        className={`rounded-lg border p-2.5 transition ${
                          msg.read || isSent
                            ? "border-gabay-border bg-white"
                            : "border-gabay-cyan/30 bg-gabay-canvas"
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedInboxIds((prev) =>
                                prev.includes(msg.id)
                                  ? prev.filter((id) => id !== msg.id)
                                  : [...prev, msg.id]
                              )
                            }
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-neutral-300 accent-gabay-black"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate font-bold text-[#0A0A0A]">
                                {msg.subject}
                              </p>
                              {!msg.read && !isSent && (
                                <span className="h-2 w-2 shrink-0 rounded-full bg-gabay-cyan" />
                              )}
                            </div>
                            <p className="text-[11px] font-medium text-neutral-500">
                              {isSent
                                ? `To: ${msg.recipientName} (${msg.recipientRole})`
                                : `From: ${msg.senderName} (${msg.senderRole})`}
                            </p>
                            <p className="mt-1 text-[11px] text-neutral-700">
                              {msg.body}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px]">
                              {!isSent && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      markInboxRead(msg.id, !msg.read)
                                    }
                                    className="inline-flex items-center gap-1 font-semibold text-gabay-link hover:underline"
                                  >
                                    <Check className="h-3 w-3" />
                                    {msg.read ? "Mark unread" : "Mark as read"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openCompose(
                                        msg.senderEmail,
                                        msg.subject.startsWith("Re:")
                                          ? msg.subject
                                          : `Re: ${msg.subject}`
                                      )
                                    }
                                    className="inline-flex items-center gap-1 font-semibold text-neutral-700 hover:underline"
                                  >
                                    <Reply className="h-3 w-3" />
                                    Reply
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  removeInboxMessage(msg.id);
                                  setSelectedInboxIds((prev) =>
                                    prev.filter((id) => id !== msg.id)
                                  );
                                }}
                                className="inline-flex items-center gap-1 font-semibold text-gabay-status-returned hover:underline"
                              >
                                <Trash2 className="h-3 w-3" />
                                Remove
                              </button>
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {/* Notifications Popover */}
          {notifOpen && (
            <div className="absolute right-0 top-12 z-40 w-[360px] rounded-card border border-gabay-border bg-white p-4 shadow-card-md">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Recent Updates ({roleNotifications.length})
                </p>
                {roleNotifications.length > 0 && (
                  <button
                    type="button"
                    onClick={() => markAllNotificationsRead(user?.role)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-gabay-link hover:underline"
                  >
                    <CheckCheck className="h-3 w-3" />
                    Mark all read
                  </button>
                )}
              </div>

              {roleNotifications.length > 0 && (
                <div className="mt-2.5 flex items-center justify-between border-b border-gabay-border pb-2 text-[11px]">
                  <label className="flex cursor-pointer items-center gap-1.5 font-medium text-neutral-600">
                    <input
                      type="checkbox"
                      checked={allNotifSelected}
                      onChange={() =>
                        setSelectedNotifIds(
                          allNotifSelected
                            ? []
                            : roleNotifications.map((n) => n.id)
                        )
                      }
                      className="h-3.5 w-3.5 rounded border-neutral-300 accent-gabay-black"
                    />
                    Select all
                  </label>
                  <div className="flex items-center gap-2">
                    {selectedNotifIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          removeNotifications(selectedNotifIds);
                          setSelectedNotifIds([]);
                        }}
                        className="font-semibold text-gabay-status-returned hover:underline"
                      >
                        Remove selected ({selectedNotifIds.length})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        removeAllNotifications(user?.role);
                        setSelectedNotifIds([]);
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-gabay-status-returned hover:underline"
                    >
                      <Trash2 className="h-3 w-3" />
                      Remove all
                    </button>
                  </div>
                </div>
              )}

              {roleNotifications.length === 0 ? (
                <p className="mt-3 rounded-lg bg-gabay-canvas p-4 text-center text-xs text-neutral-500">
                  No recent updates.
                </p>
              ) : (
                <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-0.5 text-xs">
                  {roleNotifications.map((item) => {
                    const isChecked = selectedNotifIds.includes(item.id);
                    return (
                      <li
                        key={item.id}
                        className={`rounded-lg border p-2.5 transition ${
                          item.read
                            ? "border-gabay-border bg-white opacity-75"
                            : "border-gabay-cyan/30 bg-gabay-canvas"
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() =>
                              setSelectedNotifIds((prev) =>
                                prev.includes(item.id)
                                  ? prev.filter((id) => id !== item.id)
                                  : [...prev, item.id]
                              )
                            }
                            aria-label={`Select notification ${item.title}`}
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-neutral-300 accent-gabay-black"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              {!item.read && (
                                <span
                                  style={{
                                    backgroundColor: item.color || "#26C2F0",
                                  }}
                                  className="h-2 w-2 shrink-0 rounded-full"
                                />
                              )}
                              <p
                                className={`truncate ${
                                  item.read
                                    ? "font-medium text-neutral-600"
                                    : "font-semibold text-neutral-900"
                                }`}
                              >
                                {item.title}
                              </p>
                            </div>
                            <p className="mt-0.5 text-[11px] text-neutral-500">
                              {item.message}
                            </p>
                            <div className="mt-2 flex items-center gap-3 text-[11px]">
                              <button
                                type="button"
                                onClick={() =>
                                  markNotificationRead(item.id, !item.read)
                                }
                                className="inline-flex items-center gap-1 font-semibold text-gabay-link hover:underline"
                              >
                                <Check className="h-3 w-3" />
                                {item.read ? "Mark unread" : "Mark as read"}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  removeNotification(item.id);
                                  setSelectedNotifIds((prev) =>
                                    prev.filter((id) => id !== item.id)
                                  );
                                }}
                                className="inline-flex items-center gap-1 font-semibold text-gabay-status-returned hover:underline"
                              >
                                <Trash2 className="h-3 w-3" />
                                Remove
                              </button>
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {/* Profile Popover */}
          {menuOpen && user && (
            <div className="absolute right-0 top-12 z-40 w-64 rounded-card border border-gabay-border bg-white p-4 shadow-card-md">
              <p className="text-sm font-bold text-neutral-900">
                {user.full_name}
              </p>
              <p className="text-xs text-neutral-500">{user.email}</p>
              <p className="mt-1.5 inline-flex rounded-full bg-gabay-card-muted px-2.5 py-0.5 text-[11px] font-semibold capitalize text-neutral-700">
                Role: {user.role}
                {user.program ? ` · ${user.program}` : ""}
              </p>

              <button
                type="button"
                onClick={async () => {
                  setMenuOpen(false);
                  await signOut();
                  router.replace("/login");
                }}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-gabay-border bg-gabay-card-muted px-3 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Gmail-Style Compose Inbox Modal */}
      {composeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-panel border border-gabay-border bg-white p-6 shadow-card-md">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0A0A0A]">
                New Inbox Message
              </h3>
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                className="rounded-lg p-1 text-neutral-400 hover:bg-gabay-card-muted hover:text-black"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSendMessage} className="mt-4 space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-neutral-700">
                  To (All System Accounts)
                </label>
                <select
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  className="gabay-input mt-1 text-xs"
                >
                  {availableRecipients.map((acc) => (
                    <option key={acc.id} value={acc.email}>
                      {acc.full_name} ({acc.role}
                      {acc.program ? ` · ${acc.program}` : ""}) — {acc.email}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700">
                  Subject
                </label>
                <input
                  required
                  value={composeSubject}
                  onChange={(e) => setComposeSubject(e.target.value)}
                  placeholder="e.g. Consultation follow-up or manuscript review"
                  className="gabay-input mt-1 text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700">
                  Message
                </label>
                <textarea
                  required
                  rows={4}
                  value={composeBody}
                  onChange={(e) => setComposeBody(e.target.value)}
                  placeholder="Write your message..."
                  className="gabay-input mt-1 text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setComposeOpen(false)}
                  className="gabay-btn-light text-xs"
                >
                  Cancel
                </button>
                <button type="submit" className="gabay-btn-cobalt text-xs">
                  <Send className="h-3.5 w-3.5" />
                  Send Message
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Page Heading Row */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[26px] font-bold tracking-tight text-[#0A0A0A]">
          {title}
        </h1>
        {rightSlot}
      </div>
    </header>
  );
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  FiBookOpen,
  FiExternalLink,
  FiHeadphones,
  FiLifeBuoy,
  FiMessageSquare,
  FiPaperclip,
  FiPlus,
  FiSearch,
  FiSend,
} from "react-icons/fi";
import SegmentedTabs from "@/components/shared/segmented-tabs/SegmentedTabs";
import AppButton from "@/components/shared/app-button/AppButton";
import Modal from "@/components/shared/modal/Modal";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import IsEmpty from "@/components/shared/is-empty/IsEmpty";
import PlatformContactCard from "@/components/shared/platform-contact/PlatformContactCard";
import { useT } from "@/i18n/LocaleProvider";
import { formatDateTime } from "@/lib/format";
import {
  createSupportTicketAction,
  listHelpArticlesAction,
  listMySupportTicketsAction,
  replyMySupportTicketAction,
} from "@/services/actions/support.action";
import {
  listMyFeedbackAction,
  submitFeedbackAction,
} from "@/services/actions/feedback.action";
import { notify } from "@/services/utils/helpers/alerts";
import type {
  HelpArticle,
  SupportTicket,
  SupportTicketCategory,
  SupportTicketPriority,
} from "@/services/support/support.repo";
import type {
  FeedbackCategory,
  PlatformFeedbackItem,
} from "@/services/feedback/feedback.repo";

export default function OwnerSupportView({
  initialArticles = [],
  initialTickets = [],
  initialFeedback = [],
}: {
  initialArticles?: HelpArticle[];
  initialTickets?: SupportTicket[];
  initialFeedback?: PlatformFeedbackItem[];
}) {
  const { t, locale } = useT();
  const isAr = locale === "ar";
  const [tab, setTab] = useState<"help" | "tickets" | "feedback" | "contact">(
    "help",
  );

  // Help Center state
  const [articles, setArticles] = useState<HelpArticle[]>(initialArticles);
  const [helpQuery, setHelpQuery] = useState("");
  const [helpCategory, setHelpCategory] = useState("all");

  // Tickets state
  const [tickets, setTickets] = useState<SupportTicket[]>(initialTickets);
  const [newTicketOpen, setNewTicketOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState<SupportTicketCategory>("technical");
  const [priority, setPriority] = useState<SupportTicketPriority>("normal");
  const [message, setMessage] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [creatingTicket, setCreatingTicket] = useState(false);

  const [activeTicket, setActiveTicket] = useState<SupportTicket | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replyFile, setReplyFile] = useState<File | null>(null);
  const [replying, setReplying] = useState(false);

  // Feedback state
  const [feedbackList, setFeedbackList] =
    useState<PlatformFeedbackItem[]>(initialFeedback);
  const [fbCategory, setFbCategory] =
    useState<FeedbackCategory>("feature_request");
  const [fbTitle, setFbTitle] = useState("");
  const [fbDesc, setFbDesc] = useState("");
  const [submittingFb, setSubmittingFb] = useState(false);

  const searchHelp = useCallback(async (q: string, cat: string) => {
    const res = await listHelpArticlesAction({
      ...(q.trim() ? { q: q.trim() } : {}),
      ...(cat && cat !== "all" ? { category: cat } : {}),
    });
    if (res.ok && res.data?.data) {
      setArticles(res.data.data.data);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void searchHelp(helpQuery, helpCategory);
    }, 200);
    return () => clearTimeout(id);
  }, [helpQuery, helpCategory, searchHelp]);

  const refreshTickets = async () => {
    const res = await listMySupportTicketsAction({ page: 1, limit: 30 });
    if (res.ok && res.data?.data) {
      setTickets(res.data.data.data);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append("subject", subject.trim());
    fd.append("category", category);
    fd.append("priority", priority);
    fd.append("message", message.trim());
    if (attachment) fd.append("attachment", attachment);

    setCreatingTicket(true);
    const res = await createSupportTicketAction(fd);
    setCreatingTicket(false);
    if (!res.ok) return notify.apiError(res.error);

    notify.success(t("support.ticketCreated"));
    setNewTicketOpen(false);
    setSubject("");
    setMessage("");
    setAttachment(null);
    setTickets((prev) => [res.data.data, ...prev]);
  };

  const handleReplyTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !replyText.trim()) return;
    const fd = new FormData();
    fd.append("message", replyText.trim());
    if (replyFile) fd.append("attachment", replyFile);

    setReplying(true);
    const res = await replyMySupportTicketAction(activeTicket._id, fd);
    setReplying(false);
    if (!res.ok) return notify.apiError(res.error);

    const updated = res.data.data;
    setActiveTicket(updated);
    setTickets((prev) => prev.map((tk) => (tk._id === updated._id ? updated : tk)));
    setReplyText("");
    setReplyFile(null);
    notify.success(t("support.replySent"));
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingFb(true);
    const res = await submitFeedbackAction({
      category: fbCategory,
      title: fbTitle.trim(),
      description: fbDesc.trim(),
    });
    setSubmittingFb(false);
    if (!res.ok) return notify.apiError(res.error);

    notify.success(t("feedback.submittedSuccess"));
    setFbTitle("");
    setFbDesc("");
    setFeedbackList((prev) => [res.data.data, ...prev]);
    const listRes = await listMyFeedbackAction({ page: 1, limit: 30 });
    if (listRes.ok && listRes.data?.data) {
      setFeedbackList(listRes.data.data.data);
    }
  };

  const inputCls =
    "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-main-color";

  return (
    <div className="space-y-5 p-4 lg:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs
          value={tab}
          onChange={setTab}
          options={[
            { value: "help", label: t("support.tabHelp") },
            { value: "tickets", label: t("support.tabTickets") },
            { value: "feedback", label: t("support.tabFeedback") },
            { value: "contact", label: t("support.tabContact") },
          ]}
        />
        {tab === "tickets" && (
          <AppButton onClick={() => setNewTicketOpen(true)}>
            <FiPlus className="size-4" />
            {t("support.newTicket")}
          </AppButton>
        )}
      </div>

      {/* TAB 1: HELP CENTER */}
      {tab === "help" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs">
            <div className="relative min-w-[220px] flex-1">
              <FiSearch className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                className="w-full rounded-xl border border-border bg-background py-2 pe-3 ps-9 text-sm outline-none focus:border-main-color"
                placeholder={t("support.searchHelpPlaceholder")}
                value={helpQuery}
                onChange={(e) => setHelpQuery(e.target.value)}
              />
            </div>
            <select
              className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
              value={helpCategory}
              onChange={(e) => setHelpCategory(e.target.value)}
            >
              <option value="all">{t("app.all")}</option>
              <option value="getting_started">{t("support.helpCatGettingStarted")}</option>
              <option value="pos_sales">{t("support.helpCatPos")}</option>
              <option value="inventory_purchases">{t("support.helpCatInventory")}</option>
              <option value="staff_shifts">{t("support.helpCatStaff")}</option>
              <option value="ai_analytics">{t("support.helpCatAi")}</option>
              <option value="billing_subscription">{t("support.helpCatBilling")}</option>
            </select>
          </div>

          {!articles.length ? (
            <IsEmpty message={t("app.noData")} />
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {articles.map((art) => (
                <div
                  key={art.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-card p-5 shadow-xs"
                >
                  <div className="space-y-2">
                    <div className="flex items-start gap-2.5">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-main-color/15 text-main-color">
                        <FiBookOpen className="size-4" />
                      </span>
                      <div>
                        <h3 className="text-sm font-bold text-foreground">
                          {isAr ? art.titleAr : art.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {isAr ? art.summaryAr : art.summary}
                        </p>
                      </div>
                    </div>
                    <ol className="list-decimal space-y-1 ps-6 text-xs text-foreground/90">
                      {(isAr ? art.stepsAr : art.steps).map((st, idx) => (
                        <li key={idx}>{st}</li>
                      ))}
                    </ol>
                  </div>
                  {art.actionUrl && (
                    <div className="pt-1">
                      <Link
                        href={art.actionUrl}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-main-color hover:underline"
                      >
                        {t("support.openFeature")}
                        <FiExternalLink className="size-3" />
                      </Link>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SUPPORT TICKETS */}
      {tab === "tickets" && (
        <div className="space-y-3">
          {!tickets.length ? (
            <div className="rounded-2xl border border-border bg-card p-8 text-center">
              <FiLifeBuoy className="mx-auto size-8 text-muted-foreground" />
              <p className="mt-2 text-sm text-muted-foreground">
                {t("support.noTickets")}
              </p>
              <div className="mt-4">
                <AppButton onClick={() => setNewTicketOpen(true)}>
                  <FiPlus className="size-4" />
                  {t("support.newTicket")}
                </AppButton>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {tickets.map((tk) => (
                <button
                  key={tk._id}
                  type="button"
                  onClick={() => setActiveTicket(tk)}
                  className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 text-start shadow-xs transition hover:border-main-color/40"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-main-color">
                        {tk.ticketNumber}
                      </span>
                      <span className="text-sm font-bold text-foreground">
                        {tk.subject}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      <span>{t(`support.cat_${tk.category}`) || tk.category}</span>
                      <span>•</span>
                      <span>{formatDateTime(tk.lastActivityAt, locale)}</span>
                      <span>•</span>
                      <span>
                        {tk.messages.length} {t("support.messagesCount")}
                      </span>
                    </div>
                  </div>
                  <StatusBadge value={tk.status} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: FEEDBACK & FEATURE REQUESTS */}
      {tab === "feedback" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleSubmitFeedback}
            className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-xs"
          >
            <div className="flex items-center gap-2 font-bold">
              <FiMessageSquare className="size-4 text-main-color" />
              <span>{t("feedback.submitTitle")}</span>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("feedback.submitSubtitle")}
            </p>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("feedback.category")}
              </label>
              <select
                className={inputCls}
                value={fbCategory}
                onChange={(e) => setFbCategory(e.target.value as FeedbackCategory)}
              >
                <option value="feature_request">{t("feedback.cat_feature_request")}</option>
                <option value="improvement">{t("feedback.cat_improvement")}</option>
                <option value="general_feedback">{t("feedback.cat_general_feedback")}</option>
                <option value="bug_report">{t("feedback.cat_bug_report")}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("feedback.titleLabel")}
              </label>
              <input
                required
                minLength={3}
                maxLength={200}
                className={inputCls}
                value={fbTitle}
                onChange={(e) => setFbTitle(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("feedback.descriptionLabel")}
              </label>
              <textarea
                required
                minLength={10}
                maxLength={3000}
                rows={4}
                className={inputCls}
                value={fbDesc}
                onChange={(e) => setFbDesc(e.target.value)}
              />
            </div>
            <div className="flex justify-end">
              <AppButton type="submit" loading={submittingFb}>
                <FiSend className="size-4" />
                {t("feedback.submitBtn")}
              </AppButton>
            </div>
          </form>

          <div className="space-y-3">
            <h3 className="text-sm font-bold">{t("feedback.mySubmissions")}</h3>
            {!feedbackList.length ? (
              <IsEmpty message={t("app.noData")} />
            ) : (
              feedbackList.map((item) => (
                <div
                  key={item._id}
                  className="space-y-2 rounded-2xl border border-border bg-card p-4 text-xs shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-main-color">
                      {item.referenceNumber}
                    </span>
                    <StatusBadge value={item.status} />
                  </div>
                  <div className="text-sm font-bold text-foreground">
                    {item.title}
                  </div>
                  <p className="text-muted-foreground">{item.description}</p>
                  {item.adminResponse && (
                    <div className="rounded-xl border border-main-color/25 bg-main-color/5 p-2.5 text-foreground">
                      <div className="font-bold text-main-color">
                        {t("feedback.adminResponse")}
                      </div>
                      <p className="mt-0.5">{item.adminResponse}</p>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: PLATFORM CONTACT */}
      {tab === "contact" && (
        <div className="space-y-4">
          <PlatformContactCard variant="full" />
        </div>
      )}

      {/* NEW TICKET MODAL */}
      <Modal
        open={newTicketOpen}
        onClose={() => setNewTicketOpen(false)}
        title={t("support.newTicket")}
        size="lg"
      >
        <form onSubmit={handleCreateTicket} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("support.subject")}
            </label>
            <input
              required
              minLength={3}
              maxLength={200}
              className={inputCls}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("support.category")}
              </label>
              <select
                className={inputCls}
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as SupportTicketCategory)
                }
              >
                <option value="technical">{t("support.cat_technical")}</option>
                <option value="billing_subscription">{t("support.cat_billing_subscription")}</option>
                <option value="onboarding">{t("support.cat_onboarding")}</option>
                <option value="inventory_pos">{t("support.cat_inventory_pos")}</option>
                <option value="feature_question">{t("support.cat_feature_question")}</option>
                <option value="other">{t("support.cat_other")}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("support.priority")}
              </label>
              <select
                className={inputCls}
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as SupportTicketPriority)
                }
              >
                <option value="low">{t("support.prio_low")}</option>
                <option value="normal">{t("support.prio_normal")}</option>
                <option value="high">{t("support.prio_high")}</option>
                <option value="urgent">{t("support.prio_urgent")}</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("support.message")}
            </label>
            <textarea
              required
              minLength={5}
              rows={4}
              className={inputCls}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("support.attachmentOptional")}
            </label>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,application/pdf"
              className="block w-full text-xs"
              onChange={(e) => setAttachment(e.target.files?.[0] ?? null)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <AppButton
              type="button"
              variant="outline"
              onClick={() => setNewTicketOpen(false)}
            >
              {t("app.cancel")}
            </AppButton>
            <AppButton type="submit" loading={creatingTicket}>
              <FiSend className="size-4" />
              {t("support.submitTicket")}
            </AppButton>
          </div>
        </form>
      </Modal>

      {/* TICKET THREAD MODAL */}
      <Modal
        open={Boolean(activeTicket)}
        onClose={() => {
          setActiveTicket(null);
          void refreshTickets();
        }}
        title={
          activeTicket
            ? `${activeTicket.ticketNumber} — ${activeTicket.subject}`
            : ""
        }
        size="lg"
      >
        {activeTicket && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-muted-foreground">
                {t(`support.cat_${activeTicket.category}`) || activeTicket.category}
              </span>
              <StatusBadge value={activeTicket.status} />
            </div>

            <div className="max-h-80 space-y-2.5 overflow-y-auto rounded-xl border border-border bg-muted/20 p-3">
              {activeTicket.messages.map((m) => (
                <div
                  key={m._id}
                  className={`rounded-xl border p-3 text-xs ${
                    m.senderRole === "super_admin"
                      ? "border-main-color/30 bg-main-color/5"
                      : "border-border bg-card"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-bold">
                    <span className="flex items-center gap-1.5">
                      {m.senderRole === "super_admin" && (
                        <FiHeadphones className="size-3.5 text-main-color" />
                      )}
                      {m.senderName || m.senderRole}
                    </span>
                    <span className="font-normal text-muted-foreground">
                      {formatDateTime(m.createdAt, locale)}
                    </span>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap text-foreground">
                    {m.body}
                  </p>
                  {m.attachmentFileIds && m.attachmentFileIds.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {m.attachmentFileIds.map((fid) => (
                        <a
                          key={fid}
                          href={`/api/files/${fid}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-main-color hover:underline"
                        >
                          <FiPaperclip className="size-3" />
                          {t("support.viewAttachment")}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {activeTicket.status !== "closed" && (
              <form onSubmit={handleReplyTicket} className="space-y-3">
                <textarea
                  rows={3}
                  required
                  className={inputCls}
                  placeholder={t("support.replyPlaceholder")}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,application/pdf"
                    className="text-xs"
                    onChange={(e) => setReplyFile(e.target.files?.[0] ?? null)}
                  />
                  <AppButton type="submit" loading={replying}>
                    <FiSend className="size-3.5" />
                    {t("support.sendReply")}
                  </AppButton>
                </div>
              </form>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

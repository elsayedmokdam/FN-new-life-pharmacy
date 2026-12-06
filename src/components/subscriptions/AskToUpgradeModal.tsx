"use client";

import { useState } from "react";
import { FiCheckCircle, FiSend } from "react-icons/fi";
import Modal from "@/components/shared/modal/Modal";
import AppButton from "@/components/shared/app-button/AppButton";
import Money from "@/components/shared/money/Money";
import PlatformContactCard from "@/components/shared/platform-contact/PlatformContactCard";
import { useT } from "@/i18n/LocaleProvider";
import { createUpgradeRequestAction } from "@/services/actions/upgradeRequest.action";
import { notify } from "@/services/utils/helpers/alerts";
import type { SubscriptionPlan } from "@/services/types/subscription_interface";
import type {
  PreferredContactMethod,
  SubscriptionUpgradeRequest,
} from "@/services/types/upgradeRequest_interface";

export default function AskToUpgradeModal({
  open,
  onClose,
  selectedPlan,
  currentPlanName,
  onSubmitted,
}: {
  open: boolean;
  onClose: () => void;
  selectedPlan: SubscriptionPlan | null;
  currentPlanName?: string | null;
  onSubmitted: (req: SubscriptionUpgradeRequest) => void;
}) {
  const { t } = useT();
  const [contactMethod, setContactMethod] =
    useState<PreferredContactMethod>("whatsapp");
  const [contactValue, setContactValue] = useState("");
  const [contactTime, setContactTime] = useState("");
  const [durationDays, setDurationDays] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<SubscriptionUpgradeRequest | null>(
    null,
  );

  if (!selectedPlan) return null;

  const handleClose = () => {
    setCreated(null);
    setMessage("");
    setContactTime("");
    setDurationDays("");
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await createUpgradeRequestAction({
      requestedPlanId: selectedPlan._id,
      requestedDurationDays: durationDays ? Number(durationDays) : undefined,
      preferredContactMethod: contactMethod,
      preferredContactValue: contactValue.trim() || undefined,
      preferredContactTime: contactTime.trim() || undefined,
      ownerMessage: message.trim() || undefined,
    });
    setSubmitting(false);
    if (!res.ok) return notify.apiError(res.error);
    const reqDoc = res.data.data;
    setCreated(reqDoc);
    notify.success(t("upgradeRequest.submittedSuccess"));
    onSubmitted(reqDoc);
  };

  const inputCls =
    "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-main-color";

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={
        created
          ? t("upgradeRequest.confirmedTitle")
          : t("upgradeRequest.modalTitle")
      }
      size="lg"
    >
      {created ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm">
            <div className="flex items-center gap-2 font-bold text-emerald-700 dark:text-emerald-300">
              <FiCheckCircle className="size-5 shrink-0" />
              <span>{t("upgradeRequest.submittedSuccess")}</span>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {t("upgradeRequest.confirmedDesc")}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
              <div>
                <span className="text-muted-foreground">
                  {t("upgradeRequest.referenceNumber")}:{" "}
                </span>
                <span className="font-mono font-bold text-foreground">
                  {created.referenceNumber}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">
                  {t("upgradeRequest.targetPlan")}:{" "}
                </span>
                <span className="font-bold text-foreground">
                  {created.requestedPlanSnapshot.name}
                </span>
              </div>
            </div>
          </div>

          <PlatformContactCard
            variant="compact"
            contextNote={`Upgrade Request ${created.referenceNumber} — ${created.requestedPlanSnapshot.name}`}
          />

          <div className="flex justify-end">
            <AppButton type="button" onClick={handleClose}>
              {t("app.close")}
            </AppButton>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 p-3.5 text-xs">
            <div>
              <div className="text-muted-foreground">
                {t("upgradeRequest.targetPlan")}
              </div>
              <div className="text-sm font-bold text-foreground">
                {selectedPlan.name} ({selectedPlan.code})
              </div>
              {currentPlanName && (
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  {t("upgradeRequest.currentPlan")}: {currentPlanName}
                </div>
              )}
            </div>
            <div className="text-end">
              <Money
                minor={selectedPlan.priceMinor}
                currency={selectedPlan.currency}
                className="text-base font-bold"
              />
              <div className="text-[11px] text-muted-foreground">
                {selectedPlan.durationDays} {t("upgradeRequest.days")}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 px-3.5 py-2.5 text-xs text-foreground">
            {t("upgradeRequest.manualNotice")}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("upgradeRequest.preferredContactMethod")}
              </label>
              <select
                className={inputCls}
                value={contactMethod}
                onChange={(e) =>
                  setContactMethod(e.target.value as PreferredContactMethod)
                }
              >
                <option value="whatsapp">{t("platformContact.whatsapp")}</option>
                <option value="phone">{t("upgradeRequest.methodPhone")}</option>
                <option value="email">{t("upgradeRequest.methodEmail")}</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("upgradeRequest.preferredContactValue")}
              </label>
              <input
                className={inputCls}
                dir="ltr"
                placeholder={t("upgradeRequest.contactValuePlaceholder")}
                value={contactValue}
                onChange={(e) => setContactValue(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("upgradeRequest.requestedDuration")}
              </label>
              <input
                type="number"
                min={1}
                max={1095}
                className={inputCls}
                dir="ltr"
                placeholder={String(selectedPlan.durationDays)}
                value={durationDays}
                onChange={(e) => setDurationDays(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t("upgradeRequest.preferredTime")}
              </label>
              <input
                className={inputCls}
                placeholder={t("upgradeRequest.preferredTimePlaceholder")}
                value={contactTime}
                onChange={(e) => setContactTime(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("upgradeRequest.notesLabel")}
            </label>
            <textarea
              rows={3}
              className={inputCls}
              placeholder={t("upgradeRequest.notesPlaceholder")}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <AppButton type="button" variant="outline" onClick={handleClose}>
              {t("app.cancel")}
            </AppButton>
            <AppButton type="submit" loading={submitting}>
              <FiSend className="size-4" />
              {t("upgradeRequest.submitBtn")}
            </AppButton>
          </div>
        </form>
      )}
    </Modal>
  );
}

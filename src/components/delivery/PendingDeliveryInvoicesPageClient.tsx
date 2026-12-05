"use client";

import { useState } from "react";
import { FiExternalLink } from "react-icons/fi";
import PendingDeliveriesPanel from "@/components/sales/PendingDeliveriesPanel";
import Modal from "@/components/shared/modal/Modal";
import Money from "@/components/shared/money/Money";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import { useT } from "@/i18n/LocaleProvider";
import { formatDateTime } from "@/lib/format";
import { getSaleAction } from "@/services/actions/sales.action";
import { notify } from "@/services/utils/helpers/alerts";
import { safeAction } from "@/services/utils/safeAction";
import type { PendingDeliveriesResponse } from "@/services/types/delivery_interface";
import type { SaleInvoice } from "@/services/types/sale_interface";

export default function PendingDeliveryInvoicesPageClient({
  initialData,
  initialBranchId,
}: {
  initialData?: PendingDeliveriesResponse;
  initialBranchId?: string;
}) {
  const { t, locale } = useT();
  const [detail, setDetail] = useState<SaleInvoice | null>(null);

  const openDetail = async (saleId: string) => {
    const res = await safeAction(() => getSaleAction(saleId));
    if (!res.ok) return notify.apiError(res.error);
    setDetail(res.data.data);
  };

  return (
    <div className="p-4 lg:p-6">
      <PendingDeliveriesPanel
        onOpenDetail={(id) => void openDetail(id)}
        initialData={initialData}
        initialBranchId={initialBranchId}
      />

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={`${t("sales.invoiceDetail")} — ${detail?.invoiceNumber ?? ""}`}
        size="lg"
      >
        {detail && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <div>
                <p className="font-semibold text-foreground">
                  {detail.customer?.name || "—"} •{" "}
                  <span className="font-mono" dir="ltr">
                    {detail.deliveryPhone || detail.customer?.phone || "—"}
                  </span>
                </p>
                <p>
                  {detail.branch?.name} • {formatDateTime(detail.soldAt, locale)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {detail.deliveryStatus && (
                  <StatusBadge value={detail.deliveryStatus} />
                )}
                {detail.collectionStatus && (
                  <StatusBadge value={detail.collectionStatus} />
                )}
                <a
                  href={`/api/sales/${detail._id}/pdf?lang=${locale}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-main-color hover:bg-muted"
                >
                  <FiExternalLink className="size-3.5" />
                  PDF
                </a>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 text-start">{t("pos.medicine")}</th>
                    <th className="py-2 text-center">{t("pos.qty")}</th>
                    <th className="py-2 text-end">{t("pos.lineTotal")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(detail.items ?? []).map((it) => (
                    <tr key={it._id}>
                      <td className="py-2 font-semibold">{it.medicineName}</td>
                      <td className="num py-2 text-center">
                        {it.saleQuantity ?? it.quantity}
                      </td>
                      <td className="py-2 text-end">
                        <Money minor={it.lineTotalMinor} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-2 border-t border-border pt-3 text-xs">
              <div className="flex flex-wrap justify-between gap-2 text-muted-foreground">
                <span>
                  {t("pos.subtotal")}:{" "}
                  <Money
                    minor={Math.max(
                      0,
                      detail.subtotalMinor - (detail.discountMinor ?? 0),
                    )}
                  />
                </span>
                {(detail.deliveryFeeMinor ?? 0) > 0 && (
                  <span>
                    {t("delivery.fee")}:{" "}
                    <Money minor={detail.deliveryFeeMinor ?? 0} />
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <span className="text-muted-foreground">
                    {t("delivery.invoiceTotal")}
                  </span>
                  <p className="font-bold">
                    <Money minor={detail.totalMinor} />
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    {t("delivery.amountCollected")}
                  </span>
                  <p className="font-bold text-emerald-700 dark:text-emerald-400">
                    <Money minor={detail.paidMinor ?? 0} />
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    {t("delivery.remainingAmount")}
                  </span>
                  <p className="font-bold text-amber-700 dark:text-amber-300">
                    <Money minor={detail.unpaidMinor ?? 0} />
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

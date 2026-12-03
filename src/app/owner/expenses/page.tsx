import type { Metadata } from "next";
import { FiDollarSign } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import ExpensesView from "@/components/expenses/ExpensesView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getSelectedBranchId } from "@/lib/serverBranch";
import { firstError } from "@/services/utils/helpers/firstError";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Cash Expenses" };

export default async function OwnerExpensesPage() {
  const { t } = await getT();
  const meRes = await $SERVICE_REPOSITORY.Auth.me();
  const branchId = meRes.ok
    ? await getSelectedBranchId("owner", meRes.data.data.branches)
    : "";
  const [expRes, catRes] = await Promise.all([
    $SERVICE_REPOSITORY.Expenses.getExpenses({
      page: 1,
      limit: 25,
      branchId: branchId || undefined,
    }),
    $SERVICE_REPOSITORY.Expenses.getCategories(),
  ]);
  const err = firstError(expRes, catRes);

  return (
    <div>
      <PageHeader
        icon={<FiDollarSign className="size-5" />}
        title={t("expense.title")}
        // subtitle={t("app.cashOnlyBadge")}
      />
      {err ? (
        <div className="p-6">
          <ApiError error={err} />
        </div>
      ) : (
        <ExpensesView
          initialExpenses={expRes.ok ? expRes.data.data : null}
          initialCategories={catRes.ok ? catRes.data.data : []}
          isOwner={true}
        />
      )}
    </div>
  );
}

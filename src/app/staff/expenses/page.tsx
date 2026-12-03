import type { Metadata } from "next";
import { FiDollarSign } from "react-icons/fi";
import PageHeader from "@/components/shared/page-header/PageHeader";
import ApiError from "@/components/shared/api-error/ApiError";
import ExpensesView from "@/components/expenses/ExpensesView";
import $SERVICE_REPOSITORY from "@/services/service.repo";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Drawer Expenses" };

export default async function StaffExpensesPage() {
  const { t } = await getT();
  const catRes = await $SERVICE_REPOSITORY.Expenses.getCategories();

  return (
    <div>
      <PageHeader
        icon={<FiDollarSign className="size-5" />}
        title={t("expense.title")}
        // subtitle={t("app.cashOnlyBadge")}
      />
      {!catRes.ok ? (
        <div className="p-6">
          <ApiError error={catRes.error} />
        </div>
      ) : (
        <ExpensesView
          initialExpenses={null}
          initialCategories={catRes.data.data}
          isOwner={false}
        />
      )}
    </div>
  );
}

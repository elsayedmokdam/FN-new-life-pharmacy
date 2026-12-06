export const Role = {
  SUPER_ADMIN: "super_admin",
  OWNER: "owner",
  STAFF: "staff",
} as const;

export type RoleType = (typeof Role)[keyof typeof Role];

export type UserStatus = "active" | "inactive";
export type BranchStatus = "active" | "inactive";
export type SupplierStatus = "active" | "inactive";
export type MedicineScope = "global" | "tenant";
export type MedicineStatus = "active" | "archived";
export type DosageForm =
  | "Tablet"
  | "Capsule"
  | "Syrup"
  | "Injection"
  | "Cream"
  | "Ointment"
  | "Suppository"
  | "Drops"
  | "Spray"
  | "Suspension"
  | "Gel"
  | "Sachet"
  | "Ampoule"
  | "Vial"
  | "Inhaler"
  | "Lotion"
  | "Solution"
  | "Powder"
  | "Other";

export type PackagingType =
  | "whole_pack"
  | "strip_pack"
  | "bottle"
  | "cream"
  | "ointment"
  | "ampoule"
  | "vial"
  | "sachet"
  | "suppository"
  | "other";
export type SaleUnit = "pack" | "strip";
export type CustomerType = "individual" | "institution";
export type SubscriptionPlanStatus = "active" | "archived";
export type SubscriptionStatus =
  | "active"
  | "grace_period"
  | "expired"
  | "suspended";
export type PaymentMethod = "cash" | "wallet" | "bank_transfer" | "visa";
export type SalePaymentSummary =
  | PaymentMethod
  | "mixed"
  | "credit"
  | "unpaid";
export type SalePaymentStatus = "paid" | "partial" | "unpaid";
export type CustomerLedgerType =
  | "invoice_charge"
  | "invoice_payment"
  | "overpayment_credit"
  | "credit_applied"
  | "collection"
  | "return_credit"
  | "manual_adjustment";
export type DailyClosingStatus = "closed" | "reopened";
export type PurchaseStatus =
  | "draft"
  | "processing"
  | "pending_review"
  | "approved"
  | "rejected"
  | "cancelled";
export type PurchaseSource = "manual" | "ocr";
export type DiscountType = "percent" | "amount";
export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";
export type MedicineDiscountRank = "diamond" | "gold" | "silver" | "bronze";
export type PrescriptionScanStatus =
  | "processing"
  | "ready_for_review"
  | "reviewed"
  | "confirmed_to_pos"
  | "invoiced"
  | "failed"
  | "discarded";
export type PrescriptionItemMatchStatus =
  | "available"
  | "out_of_stock"
  | "not_found"
  | "needs_review";
export type BatchStatus = "active" | "depleted" | "expired" | "reset";
export type StockMovementType =
  | "purchase_in"
  | "purchase_cancel_out"
  | "purchase_return_out"
  | "sale_out"
  | "return_in"
  | "return_damaged_loss"
  | "adjustment_in"
  | "adjustment_out"
  | "transfer_in"
  | "transfer_out"
  | "stock_reset";
export type StockAdjustmentType =
  | "positive"
  | "negative"
  | "damaged"
  | "expired"
  | "missing"
  | "physical_correction";
export type SaleInvoiceType = "immediate" | "delivery";
export type DeliveryStatus =
  | "preparing"
  | "out_for_delivery"
  | "delivered"
  | "failed"
  | "partially_returned"
  | "returned"
  | "delivered_awaiting_collection"
  | "returned_awaiting_reconciliation"
  | "completed"
  | "cancelled";
export type DeliveryCollectionStatus =
  | "pending_collection"
  | "partially_collected"
  | "fully_collected"
  | "reconciliation_required";
export type DeliveryPersonType =
  | "internal_employee"
  | "external_individual"
  | "external_company";
export type SaleStatus =
  | "completed"
  | "partially_returned"
  | "fully_returned"
  | "pending_delivery"
  | "cancelled";
export type AttendanceStatus =
  | "not_started"
  | "on_time"
  | "late"
  | "missed"
  | "excused";
export type SalaryFrequency = "monthly" | "weekly" | "daily";
export type EmployeeAdjustmentType = "bonus" | "deduction";
export type DeductionTreatment = "salary_offset" | "cash_recovery";
export type EmployeeAdjustmentStatus =
  | "pending_approval"
  | "approved"
  | "rejected"
  | "paid"
  | "reversed";
export type ReturnCondition =
  | "sellable"
  | "damaged"
  | "expired"
  | "opened"
  | "quarantined";
export type ShiftStatus = "open" | "closed";
export type DiscrepancyStatus = "balanced" | "surplus" | "shortage";
export type CashMovementType = "deposit" | "withdrawal";
export type WhatsappFrequency = "daily" | "weekly";
export type Period =
  | "today"
  | "yesterday"
  | "this_week"
  | "this_month"
  | "last_month"
  | "custom"
  | "all";
export type ReportKind =
  | "profit"
  | "sales"
  | "purchases"
  | "expenses"
  | "inventory_valuation"
  | "handovers"
  | "returns"
  | "branch_comparison"
  | "staff_performance"
  | "delivery_performance"
  | "supplier_ledger"
  | "attendance";
export type ThemeMode = "light" | "dark" | "system";
export type LocaleCode = "ar" | "en";

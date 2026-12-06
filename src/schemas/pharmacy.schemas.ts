import * as z from "zod";
import type { TFn } from "@/i18n/dictionaries";
import {
  dateRule,
  emailRule,
  moneyRule,
  nameRule,
  nonNegIntStringRule,
  optionalEmailRule,
  optionalMoneyRule,
  optionalPhoneRule,
  phoneRule,
  rateRule,
  strongPasswordRule,
} from "./common";

export const branchSchema = (t: TFn) =>
  z.object({
    name: nameRule(t),
    address: z.string().trim().min(3, t("val.minChars", { min: 3 })).max(300),
    phone: phoneRule(t),
    receiptHeader: z.string().trim().max(300).optional(),
    receiptFooter: z.string().trim().max(300).optional(),
  });

export const createStaffSchema = (t: TFn) =>
  z
    .object({
      fullName: nameRule(t),
      email: emailRule(t),
      phone: optionalPhoneRule(t),
      password: strongPasswordRule(t),
      confirmPassword: z.string().min(1, t("val.required")),
      maxDiscountPct: rateRule(t),
    })
    .refine((d) => d.password === d.confirmPassword, {
      message: t("val.passwordMatch"),
      path: ["confirmPassword"],
    });

export const updateStaffSchema = (t: TFn) =>
  z.object({
    fullName: nameRule(t),
    email: emailRule(t),
    phone: optionalPhoneRule(t),
    maxDiscountPct: rateRule(t),
  });

export const medicineSchema = (t: TFn) =>
  z.object({
    brandName: z.string().trim().min(2, t("val.name")).max(160),
    brandNameAr: z.string().trim().max(160).optional(),
    genericName: z.string().trim().max(160).optional(),
    barcode: z
      .string()
      .trim()
      .refine((v) => !v || (v.length >= 3 && v.length <= 256), t("val.minChars", { min: 3 }))
      .optional(),
    activeIngredient: z.string().trim().max(200).optional(),
    concentration: z.string().trim().max(80).optional(),
    dosageForm: z.string().trim().max(80).optional(),
    packageSize: z.string().trim().max(80).optional(),
    manufacturer: z.string().trim().max(140).optional(),
    unitOfMeasurement: z.string().trim().max(40).optional(),
    registrationNumber: z.string().trim().max(80).optional(),
    isStripBased: z.boolean().optional(),
    stripsPerPack: z.string().trim().optional(),
    packagingType: z.string().trim().optional(),
    stripSellingPriceMajor: optionalMoneyRule(t).optional(),
    purchasePriceMajor: optionalMoneyRule(t, { minMinor: 0 }),
    sellingPriceMajor: optionalMoneyRule(t, { minMinor: 0 }),
    minStockThreshold: nonNegIntStringRule(t),
  });

export const supplierSchema = (t: TFn) =>
  z.object({
    name: nameRule(t),
    phone: optionalPhoneRule(t),
    email: optionalEmailRule(t),
    address: z.string().trim().max(300).optional(),
    notes: z.string().trim().max(1000).optional(),
  });

export const expenseCategorySchema = (t: TFn) =>
  z.object({
    name: nameRule(t),
    nameAr: z.string().trim().max(80).optional(),
  });

export const expenseSchema = (t: TFn) =>
  z.object({
    branchId: z.string().min(1, t("val.required")),
    categoryId: z.string().min(1, t("val.required")),
    amountMajor: moneyRule(t, { minMinor: 1 }),
    expenseDate: dateRule(t),
    description: z.string().trim().max(1000).optional(),
    otherDescription: z.string().trim().max(1000).optional(),
    paidFromDrawer: z.boolean().optional(),
  });

export const editExpenseSchema = (t: TFn) =>
  z.object({
    categoryId: z.string().min(1, t("val.required")),
    amountMajor: moneyRule(t, { minMinor: 1 }),
    expenseDate: dateRule(t),
    description: z.string().trim().max(1000).optional(),
    otherDescription: z.string().trim().max(1000).optional(),
  });

export const openShiftSchema = (t: TFn) =>
  z.object({
    openingCashMajor: moneyRule(t, { minMinor: 0 }),
  });

export const cashMovementSchema = (t: TFn) =>
  z.object({
    type: z.enum(["deposit", "withdrawal"]),
    amountMajor: moneyRule(t, { minMinor: 1 }),
    reason: z.string().trim().min(3, t("val.minChars", { min: 3 })).max(500),
  });

export const handoverShiftSchema = (t: TFn) =>
  z.object({
    actualCashMajor: moneyRule(t, { minMinor: 0 }),
    notes: z.string().trim().max(1000).optional(),
  });

export const stockAdjustmentSchema = (t: TFn) =>
  z.object({
    branchId: z.string().min(1, t("val.required")),
    medicineId: z.string().min(1, t("val.required")),
    adjustmentType: z.enum([
      "damaged",
      "expired",
      "missing",
      "negative",
      "positive",
      "physical_correction",
    ]),
    quantityDelta: z
      .string()
      .trim()
      .refine((v) => /^-?\d+$/.test(v) && Number(v) !== 0, t("val.nonZero")),
    reason: z.string().trim().min(3, t("val.minChars", { min: 3 })).max(1000),
  });

export const resetInventorySchema = (t: TFn) =>
  z.object({
    scope: z.enum(["branch", "all_branches"]),
    branchId: z.string().optional(),
    reason: z.string().trim().min(5, t("val.minChars", { min: 5 })).max(1000),
    confirmText: z.literal("RESET INVENTORY", {
      message: t("val.resetConfirm"),
    }),
    password: z.string().min(1, t("val.required")),
  });

export const businessSettingsSchema = (t: TFn) =>
  z.object({
    businessName: nameRule(t),
    businessPhone: optionalPhoneRule(t),
    businessAddress: z.string().trim().max(300).optional(),
    currency: z.string().trim().min(3, t("val.required")).max(10),
    timezone: z.string().trim().min(3, t("val.required")).max(60),
    receiptHeader: z.string().trim().max(300).optional(),
    receiptFooter: z.string().trim().max(300).optional(),
    shiftLateGraceMinutes: z
      .string()
      .trim()
      .optional()
      .refine((v) => !v || (/^\d+$/.test(v) && Number(v) >= 0 && Number(v) <= 120), t("val.positiveInt")),
  });

export const inventorySettingsSchema = (t: TFn) =>
  z
    .object({
      analysisPeriodDays: z
        .string()
        .trim()
        .refine(
          (v) => /^\d+$/.test(v) && Number(v) >= 30 && Number(v) <= 180,
          t("val.positiveInt"),
        ),
      criticalDays: z
        .string()
        .trim()
        .refine(
          (v) => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 363,
          t("val.positiveInt"),
        ),
      warningDays: z
        .string()
        .trim()
        .refine(
          (v) => /^\d+$/.test(v) && Number(v) >= 2 && Number(v) <= 364,
          t("val.positiveInt"),
        ),
      approachingLowDays: z
        .string()
        .trim()
        .refine(
          (v) => /^\d+$/.test(v) && Number(v) >= 3 && Number(v) <= 365,
          t("val.positiveInt"),
        ),
      defaultLeadTimeDays: z
        .string()
        .trim()
        .optional()
        .refine(
          (v) => !v || (/^\d+$/.test(v) && Number(v) >= 0 && Number(v) <= 180),
          t("val.positiveInt"),
        ),
      defaultSafetyStockDays: z
        .string()
        .trim()
        .refine(
          (v) => /^\d+$/.test(v) && Number(v) >= 0 && Number(v) <= 180,
          t("val.positiveInt"),
        ),
      defaultReorderCoverageDays: z
        .string()
        .trim()
        .refine(
          (v) => /^\d+$/.test(v) && Number(v) >= 7 && Number(v) <= 365,
          t("val.positiveInt"),
        ),
      slowStockDays: z
        .string()
        .trim()
        .refine(
          (v) => /^\d+$/.test(v) && Number(v) >= 7 && Number(v) <= 365,
          t("val.positiveInt"),
        ),
      expiryAlertDaysText: z.string().trim().optional(),
      posNearExpiryAlertDays: z
        .string()
        .trim()
        .optional()
        .refine(
          (v) => !v || (/^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 365),
          t("val.positiveInt"),
        ),
      defaultMaxDiscountPct: z.string().trim().optional(),
      allowAnonymousReturns: z.boolean().optional(),
    })
    .refine(
      (v) =>
        Number(v.criticalDays) < Number(v.warningDays) &&
        Number(v.warningDays) < Number(v.approachingLowDays),
      {
        message: t("settings.thresholdOrderError"),
        path: ["criticalDays"],
      },
    );

export const whatsappSettingsSchema = (t: TFn) =>
  z.object({
    inAppEnabled: z.boolean(),
    lowStockAlerts: z.boolean(),
    expiryAlerts: z.boolean(),
    deadStockAlerts: z.boolean(),
    handoverDiscrepancyAlerts: z.boolean(),
    subscriptionAlerts: z.boolean(),
    shiftLateAlerts: z.boolean().optional(),
    deliveryAlerts: z.boolean().optional(),
    payrollApprovalAlerts: z.boolean().optional(),
    whatsappEnabled: z.boolean(),
    whatsappPhone: optionalPhoneRule(t),
    whatsappFrequency: z.enum(["daily", "weekly"]),
    whatsappDeadStockEnabled: z.boolean(),
    whatsappInventoryAlertsEnabled: z.boolean(),
    whatsappSubscriptionAlertsEnabled: z.boolean(),
  });

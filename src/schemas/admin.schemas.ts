import * as z from "zod";
import type { TFn } from "@/i18n/dictionaries";
import {
  emailRule,
  moneyRule,
  nameRule,
  nonNegIntStringRule,
  optionalMoneyRule,
  optionalPhoneRule,
  positiveIntStringRule,
  strongPasswordRule,
} from "./common";

export const createOwnerSchema = (t: TFn) =>
  z
    .object({
      fullName: nameRule(t),
      email: emailRule(t),
      phone: optionalPhoneRule(t),
      businessName: z.string().trim().max(120).optional(),
      password: strongPasswordRule(t),
      confirmPassword: z.string().min(1, t("val.required")),
      planId: z.string().optional(),
      cashAmountMajor: optionalMoneyRule(t, { minMinor: 1 }),
      referenceNote: z.string().trim().max(500).optional(),
    })
    .refine((d) => d.password === d.confirmPassword, {
      message: t("val.passwordMatch"),
      path: ["confirmPassword"],
    });

export const updateOwnerSchema = (t: TFn) =>
  z.object({
    fullName: nameRule(t),
    email: emailRule(t),
    phone: optionalPhoneRule(t),
  });

export const planSchema = (t: TFn, mode: "create" | "edit" = "create") =>
  z.object({
    name: nameRule(t),
    code:
      mode === "create"
        ? z.string().trim().min(2, t("val.required")).max(40)
        : z.string().optional(),
    description: z.string().trim().max(500).optional(),
    priceMajor: moneyRule(t, { minMinor: 0 }),
    durationDays: positiveIntStringRule(t),
    maxBranches: positiveIntStringRule(t),
    maxStaff: positiveIntStringRule(t),
    monthlyOcrQuota: nonNegIntStringRule(t),
    monthlyPrescriptionAiQuota: nonNegIntStringRule(t),
    monthlyWhatsappQuota: nonNegIntStringRule(t),
    featureOcr: z.boolean().optional(),
    featureWhatsapp: z.boolean().optional(),
    featureMultiBranch: z.boolean().optional(),
    featureInventoryForecasting: z.boolean().optional(),
    featureAiPrescriptionScanner: z.boolean().optional(),
    featureMedicineProfitabilityAnalytics: z.boolean().optional(),
    status: z.enum(["active", "archived"]).optional(),
  });

export const assignSubscriptionSchema = (t: TFn) =>
  z.object({
    ownerId: z.string().min(1, t("val.required")),
    planId: z.string().min(1, t("val.required")),
    amountMajor: moneyRule(t, { minMinor: 1 }),
    referenceNote: z.string().trim().max(500).optional(),
  });

export const renewSubscriptionSchema = (t: TFn) =>
  z.object({
    planId: z.string().optional(),
    durationDays: z.string().trim().optional(),
    amountMajor: moneyRule(t, { minMinor: 1 }),
    referenceNote: z.string().trim().max(500).optional(),
  });

export const platformSettingsSchema = (t: TFn) =>
  z.object({
    businessName: nameRule(t),
    currency: z.string().trim().min(3, t("val.required")).max(10),
    timezone: z.string().trim().min(3, t("val.required")).max(60),
    subscriptionGraceDays: nonNegIntStringRule(t),
    ocrGloballyEnabled: z.boolean(),
    whatsappGloballyEnabled: z.boolean(),
  });

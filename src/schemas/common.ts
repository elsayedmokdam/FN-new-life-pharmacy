import * as z from "zod";
import { parseMinor, parseRateBps } from "@/lib/money";
import type { TFn } from "@/i18n/dictionaries";

export const PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/;
export const PHONE_REGEX = /^\+?[0-9]{8,15}$/;
export const OTP_REGEX = /^[0-9]{6}$/;
export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const nameRule = (t: TFn) =>
  z.string().trim().min(2, t("val.name")).max(100, t("val.name"));

export const emailRule = (t: TFn) =>
  z.string().trim().email(t("val.email")).toLowerCase();

export const optionalEmailRule = (t: TFn) =>
  z
    .string()
    .trim()
    .refine((v) => !v || z.email().safeParse(v).success, t("val.email"));

export const loginPasswordRule = (t: TFn) =>
  z.string().min(1, t("val.required")).max(128);

export const strongPasswordRule = (t: TFn) =>
  z
    .string()
    .min(8, t("val.passwordWeak"))
    .max(64, t("val.passwordWeak"))
    .regex(PASSWORD_REGEX, t("val.passwordWeak"));

export const phoneRule = (t: TFn) =>
  z.string().trim().regex(PHONE_REGEX, t("val.phone"));

export const optionalPhoneRule = (t: TFn) =>
  z
    .string()
    .trim()
    .refine((v) => !v || PHONE_REGEX.test(v), t("val.phone"));

export const otpRule = (t: TFn) =>
  z.string().trim().regex(OTP_REGEX, t("val.otp"));

export const dateRule = (t: TFn) =>
  z.string().trim().regex(DATE_REGEX, t("val.date"));

export const moneyRule = (t: TFn, { minMinor = 0 } = {}) =>
  z
    .string()
    .trim()
    .refine((v) => {
      const m = parseMinor(v);
      return m !== null && m >= minMinor;
    }, minMinor > 0 ? t("val.positiveMoney") : t("val.money"));

export const optionalMoneyRule = (t: TFn, { minMinor = 0 } = {}) =>
  z
    .string()
    .trim()
    .refine((v) => {
      if (!v) return true;
      const m = parseMinor(v);
      return m !== null && m >= minMinor;
    }, minMinor > 0 ? t("val.positiveMoney") : t("val.money"));

export const rateRule = (t: TFn) =>
  z
    .string()
    .trim()
    .refine((v) => !v || parseRateBps(v) !== null, t("val.rate"));

export const positiveIntStringRule = (t: TFn) =>
  z
    .string()
    .trim()
    .refine((v) => /^\d+$/.test(v) && Number(v) >= 1, t("val.positiveInt"));

export const nonNegIntStringRule = (t: TFn) =>
  z
    .string()
    .trim()
    .refine((v) => /^\d+$/.test(v) && Number(v) >= 0, t("val.nonNegInt"));

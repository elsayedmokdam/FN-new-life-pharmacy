import * as z from "zod";
import type { TFn } from "@/i18n/dictionaries";
import {
  emailRule,
  loginPasswordRule,
  nameRule,
  optionalPhoneRule,
  otpRule,
  strongPasswordRule,
} from "./common";

export const loginSchema = (t: TFn) =>
  z.object({
    email: emailRule(t),
    password: loginPasswordRule(t),
  });

export const otpSchema = (t: TFn) =>
  z.object({
    otp: otpRule(t),
  });

export const forgotPasswordSchema = (t: TFn) =>
  z.object({
    email: emailRule(t),
  });

export const resetPasswordSchema = (t: TFn) =>
  z
    .object({
      newPassword: strongPasswordRule(t),
      confirmPassword: z.string().min(1, t("val.required")),
    })
    .refine((d) => d.newPassword === d.confirmPassword, {
      message: t("val.passwordMatch"),
      path: ["confirmPassword"],
    });

export const changePasswordSchema = (t: TFn) =>
  z
    .object({
      currentPassword: loginPasswordRule(t),
      newPassword: strongPasswordRule(t),
      confirmPassword: z.string().min(1, t("val.required")),
    })
    .refine((d) => d.newPassword === d.confirmPassword, {
      message: t("val.passwordMatch"),
      path: ["confirmPassword"],
    });

export const updateProfileSchema = (t: TFn) =>
  z.object({
    fullName: nameRule(t),
    phone: optionalPhoneRule(t),
    mfaEnabled: z.boolean().optional(),
  });

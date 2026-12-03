"use server";

import { cookies } from "next/headers";
import $SERVICE_REPOSITORY from "../service.repo";
import { invalidIdResult, isObjectId } from "../utils/helpers/validators";
import type { ChangePasswordPayload, UpdateProfilePayload } from "../types/auth_interface";
import type { PaginationParams } from "../types/api_interface";

export async function loginAction(payload: { email: string; password: string }) {
  return $SERVICE_REPOSITORY.Auth.login(payload);
}

export async function resendOtpAction(payload: { challengeId: string }) {
  if (!isObjectId(payload.challengeId)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Auth.resendOtp(payload);
}

export async function forgotPasswordAction(payload: { email: string }) {
  return $SERVICE_REPOSITORY.Auth.forgotPassword(payload);
}

export async function verifyPasswordResetOtpAction(payload: { challengeId: string; otp: string }) {
  if (!isObjectId(payload.challengeId)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Auth.verifyPasswordResetOtp(payload);
}

export async function resendPasswordResetOtpAction(payload: { challengeId: string }) {
  if (!isObjectId(payload.challengeId)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Auth.resendPasswordResetOtp(payload);
}

export async function resetPasswordAction(payload: {
  challengeId: string;
  resetToken: string;
  newPassword: string;
  confirmPassword: string;
}) {
  if (!isObjectId(payload.challengeId)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Auth.resetPassword(payload);
}

export async function logoutAction() {
  const res = await $SERVICE_REPOSITORY.Auth.logout();
  (await cookies()).delete("branchId");
  return res;
}

export async function meAction() {
  return $SERVICE_REPOSITORY.Auth.me();
}

export async function updateProfileAction(payload: UpdateProfilePayload) {
  return $SERVICE_REPOSITORY.Auth.updateProfile(payload);
}

export async function changePasswordAction(payload: ChangePasswordPayload) {
  return $SERVICE_REPOSITORY.Auth.changePassword(payload);
}

export async function getSessionsAction() {
  return $SERVICE_REPOSITORY.Auth.getSessions();
}

export async function revokeSessionAction(id: string) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Auth.revokeSession(id);
}

export async function getLoginHistoryAction(params: PaginationParams = {}) {
  return $SERVICE_REPOSITORY.Auth.getLoginHistory(params);
}

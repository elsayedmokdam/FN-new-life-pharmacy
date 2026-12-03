"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import { invalidIdResult, isObjectId } from "../utils/helpers/validators";
import type { ListParams } from "../types/api_interface";

export async function getNotificationsAction(params: ListParams & { unread?: "true" | "false"; status?: "active" | "resolved"; type?: string } = {}) {
  return $SERVICE_REPOSITORY.Notifications.getNotifications(params);
}

export async function markNotificationReadAction(id: string) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Notifications.markRead(id);
}

export async function resolveNotificationAction(id: string) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Notifications.resolve(id);
}

export async function markAllNotificationsReadAction() {
  return $SERVICE_REPOSITORY.Notifications.markAllRead();
}

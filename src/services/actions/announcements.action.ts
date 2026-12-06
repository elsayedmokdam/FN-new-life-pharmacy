"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import type { AdminAnnouncement } from "../announcements/announcements.repo";

export async function getActiveAnnouncementsAction() {
  return $SERVICE_REPOSITORY.Announcements.getActive();
}

export async function markAnnouncementReadAction(id: string) {
  return $SERVICE_REPOSITORY.Announcements.markRead(id);
}

export async function dismissAnnouncementAction(id: string) {
  return $SERVICE_REPOSITORY.Announcements.dismiss(id);
}

export async function listAdminAnnouncementsAction(
  params: Record<string, unknown> = {},
) {
  return $SERVICE_REPOSITORY.Announcements.listAdmin(params);
}

export async function createAdminAnnouncementAction(
  payload: Partial<AdminAnnouncement>,
) {
  return $SERVICE_REPOSITORY.Announcements.createAdmin(payload);
}

export async function updateAdminAnnouncementAction(
  id: string,
  payload: Partial<AdminAnnouncement>,
) {
  return $SERVICE_REPOSITORY.Announcements.updateAdmin(id, payload);
}

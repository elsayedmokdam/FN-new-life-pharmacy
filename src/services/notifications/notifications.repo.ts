import { getNotificationsService } from "./getNotifications.service";
import { markNotificationReadService } from "./markNotificationRead.service";
import { markAllNotificationsReadService } from "./markAllNotificationsRead.service";
import { resolveNotificationService } from "./resolveNotification.service";

export const NotificationsRepo = {
  getNotifications: getNotificationsService,
  markRead: markNotificationReadService,
  markAllRead: markAllNotificationsReadService,
  resolve: resolveNotificationService,
};

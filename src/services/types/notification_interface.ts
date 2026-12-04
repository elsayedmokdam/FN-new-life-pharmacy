export interface NotificationItem {
  _id: string;
  title: string;
  titleAr?: string;
  message: string;
  messageAr?: string;
  type: string;
  severity: "info" | "warning" | "critical";
  isRead: boolean;
  status?: "active" | "resolved";
  resolvedAt?: string | null;
  actionUrl?: string | null;
  metadata?: {
    currentStock?: number;
    threshold?: number;
    suggestedReorderQty?: number;
    planName?: string;
    expirationDate?: string;
    remainingDays?: number;
    intervalDays?: number;
    delayMinutes?: number;
    employeeName?: string;
    invoiceNumber?: string;
    amountMinor?: number;
  } | null;
  createdAt: string;
}

export interface ActivityLogItem {
  _id: string;
  action: string;
  entityType?: string;
  entityId?: string;
  reason?: string;
  ipAddress?: string;
  user?: {
    _id: string;
    fullName: string;
    email?: string;
    role?: string;
  };
  branch?: {
    _id: string;
    name: string;
  };
  createdAt: string;
}

"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import type {
  FeedbackCategory,
  FeedbackStatus,
} from "../feedback/feedback.repo";

export async function submitFeedbackAction(payload: {
  category: FeedbackCategory;
  title: string;
  description: string;
  moduleArea?: string;
}) {
  return $SERVICE_REPOSITORY.Feedback.submit(payload);
}

export async function listMyFeedbackAction(
  params: Record<string, unknown> = {},
) {
  return $SERVICE_REPOSITORY.Feedback.listMy(params);
}

export async function listAdminFeedbackAction(
  params: Record<string, unknown> = {},
) {
  return $SERVICE_REPOSITORY.Feedback.listAdmin(params);
}

export async function updateAdminFeedbackAction(
  id: string,
  payload: {
    status?: FeedbackStatus;
    category?: FeedbackCategory;
    internalNote?: string;
    adminResponse?: string | null;
  },
) {
  return $SERVICE_REPOSITORY.Feedback.updateAdmin(id, payload);
}

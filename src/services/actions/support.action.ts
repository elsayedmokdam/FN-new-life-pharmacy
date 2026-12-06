"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import type {
  SupportTicketPriority,
  SupportTicketStatus,
} from "../support/support.repo";

export async function listHelpArticlesAction(
  params: { q?: string; category?: string } = {},
) {
  return $SERVICE_REPOSITORY.Support.listHelpArticles(params);
}

export async function createSupportTicketAction(formData: FormData) {
  return $SERVICE_REPOSITORY.Support.createTicket(formData);
}

export async function listMySupportTicketsAction(
  params: Record<string, unknown> = {},
) {
  return $SERVICE_REPOSITORY.Support.listMyTickets(params);
}

export async function replyMySupportTicketAction(
  id: string,
  formData: FormData,
) {
  return $SERVICE_REPOSITORY.Support.replyMyTicket(id, formData);
}

export async function listAdminSupportTicketsAction(
  params: Record<string, unknown> = {},
) {
  return $SERVICE_REPOSITORY.Support.listAdminTickets(params);
}

export async function replyAdminSupportTicketAction(
  id: string,
  formData: FormData,
) {
  return $SERVICE_REPOSITORY.Support.replyAdminTicket(id, formData);
}

export async function updateAdminSupportTicketAction(
  id: string,
  payload: {
    status?: SupportTicketStatus;
    priority?: SupportTicketPriority;
    assignedAdminId?: string | null;
  },
) {
  return $SERVICE_REPOSITORY.Support.updateAdminTicket(id, payload);
}

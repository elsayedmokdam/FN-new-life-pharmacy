"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import { invalidIdResult, isObjectId } from "../utils/helpers/validators";
import type { ListParams } from "../types/api_interface";
import type { CreatePlanPayload, UpdatePlanPayload } from "../types/subscription_interface";

export async function getPlansAction(params: { status?: string } = {}) {
  return $SERVICE_REPOSITORY.Subscriptions.getPlans(params);
}

export async function createPlanAction(payload: CreatePlanPayload) {
  return $SERVICE_REPOSITORY.Subscriptions.createPlan(payload);
}

export async function updatePlanAction(id: string, payload: UpdatePlanPayload) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Subscriptions.updatePlan(id, payload);
}

export async function syncPlanSubscribersAction(
  id: string,
  payload: { confirm: true; reason?: string },
) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Subscriptions.syncPlanSubscribers(id, payload);
}

export async function getMySubscriptionAction() {
  return $SERVICE_REPOSITORY.Subscriptions.getMySubscription();
}

export async function getSubscriptionsAction(params: ListParams & { status?: string; ownerId?: string } = {}) {
  return $SERVICE_REPOSITORY.Subscriptions.getSubscriptions(params);
}

export async function getCashCollectionsAction(
  params: ListParams & { ownerId?: string; recordedBy?: string; from?: string; to?: string } = {},
) {
  return $SERVICE_REPOSITORY.Subscriptions.getCashCollections(params);
}

export async function createSubscriptionAction(
  payload:
    | FormData
    | {
        ownerId: string;
        planId: string;
        startsAt?: string;
        amountMinor: number;
        collectedAt?: string;
        paymentMethod: "cash";
        referenceNote?: string;
      },
) {
  return $SERVICE_REPOSITORY.Subscriptions.createSubscription(payload);
}

export async function renewSubscriptionAction(
  id: string,
  payload:
    | FormData
    | {
        planId?: string;
        durationDays?: number;
        amountMinor: number;
        collectedAt?: string;
        paymentMethod: "cash";
        referenceNote?: string;
      },
) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Subscriptions.renewSubscription(id, payload);
}

export async function setSubscriptionStatusAction(
  id: string,
  payload: { status: "active" | "suspended"; reason?: string },
) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Subscriptions.setSubscriptionStatus(id, payload);
}

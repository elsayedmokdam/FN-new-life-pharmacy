"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import type { ListParams } from "../types/api_interface";
import type {
  CreateAdjustmentPayload,
  CreateTransferPayload,
  MedicineForecastOverrides,
  ReceiveTransferPayload,
  RemoveStockPayload,
  ResetInventoryPayload,
  ResolveTransferDiscrepancyPayload,
} from "../types/inventory_interface";
import type { ForecastListParams } from "../inventory/forecasting.service";

export async function getInventoryAction(params: ListParams & { branchId?: string; stockStatus?: string } = {}) {
  return $SERVICE_REPOSITORY.Inventory.getInventory(params);
}

export async function getAvailabilityAction(params: { medicineId?: string; search?: string; barcode?: string } = {}) {
  return $SERVICE_REPOSITORY.Inventory.getAvailability(params);
}

export async function getBatchesAction(
  params: ListParams & { branchId?: string; medicineId?: string; status?: string; expiringWithinDays?: number; expiredOnly?: "true" | "false" } = {},
) {
  return $SERVICE_REPOSITORY.Inventory.getBatches(params);
}

export async function getMovementsAction(
  params: ListParams & { branchId?: string; medicineId?: string; type?: string; from?: string; to?: string } = {},
) {
  return $SERVICE_REPOSITORY.Inventory.getMovements(params);
}

export async function createAdjustmentAction(payload: CreateAdjustmentPayload) {
  return $SERVICE_REPOSITORY.Inventory.createAdjustment(payload);
}

export async function removeStockAction(payload: RemoveStockPayload) {
  return $SERVICE_REPOSITORY.Inventory.removeStock(payload);
}

export async function getAdjustmentsAction(
  params: ListParams & {
    branchId?: string;
    medicineId?: string;
    adjustmentType?: string;
    from?: string;
    to?: string;
  } = {},
) {
  return $SERVICE_REPOSITORY.Inventory.getAdjustments(params);
}

export async function resetInventoryAction(payload: ResetInventoryPayload) {
  return $SERVICE_REPOSITORY.Inventory.resetInventory(payload);
}

export async function getLowStockAlertsAction(params: { branchId?: string } = {}) {
  return $SERVICE_REPOSITORY.Inventory.getLowStockAlerts(params);
}

export async function getExpiryAlertsAction(params: { branchId?: string; days?: number } = {}) {
  return $SERVICE_REPOSITORY.Inventory.getExpiryAlerts(params);
}

export async function getDeadStockAlertsAction(params: ListParams & { branchId?: string; days?: number } = {}) {
  return $SERVICE_REPOSITORY.Inventory.getDeadStockAlerts(params);
}

export async function getTransfersAction(
  params: ListParams & {
    branchId?: string;
    sourceBranchId?: string;
    destinationBranchId?: string;
    direction?: "all" | "incoming" | "outgoing";
    status?: string;
  } = {},
) {
  return $SERVICE_REPOSITORY.Inventory.getTransfers(params);
}

export async function getTransferByIdAction(id: string) {
  return $SERVICE_REPOSITORY.Inventory.getTransferById(id);
}

export async function requestTransferAction(payload: CreateTransferPayload) {
  return $SERVICE_REPOSITORY.Inventory.requestTransfer(payload);
}

export async function submitDraftTransferAction(id: string) {
  return $SERVICE_REPOSITORY.Inventory.submitDraftTransfer(id);
}

export async function approveTransferAction(id: string) {
  return $SERVICE_REPOSITORY.Inventory.approveTransfer(id);
}

export async function dispatchTransferAction(
  id: string,
  payload: { notes?: string; idempotencyKey?: string } = {},
) {
  return $SERVICE_REPOSITORY.Inventory.dispatchTransfer(id, payload);
}

export async function receiveTransferAction(
  id: string,
  payload: ReceiveTransferPayload,
) {
  return $SERVICE_REPOSITORY.Inventory.receiveTransfer(id, payload);
}

export async function resolveTransferDiscrepancyAction(
  id: string,
  discrepancyId: string,
  payload: ResolveTransferDiscrepancyPayload,
) {
  return $SERVICE_REPOSITORY.Inventory.resolveTransferDiscrepancy(
    id,
    discrepancyId,
    payload,
  );
}

export async function cancelTransferAction(id: string, reason: string) {
  return $SERVICE_REPOSITORY.Inventory.cancelTransfer(id, reason);
}

export async function completeTransferAction(id: string) {
  return $SERVICE_REPOSITORY.Inventory.completeTransfer(id);
}

export async function rejectTransferAction(id: string, reason: string) {
  return $SERVICE_REPOSITORY.Inventory.rejectTransfer(id, reason);
}

export async function updateStockThresholdAction(
  id: string,
  payload: { minStockThreshold?: number; suggestedReorderQty?: number },
) {
  return $SERVICE_REPOSITORY.Inventory.updateStockThreshold(id, payload);
}

export async function getForecastsAction(params: ForecastListParams = {}) {
  return $SERVICE_REPOSITORY.Inventory.getForecasts(params);
}

export async function getForecastSummaryAction(params: { branchId?: string } = {}) {
  return $SERVICE_REPOSITORY.Inventory.getForecastSummary(params);
}

export async function getMedicineForecastDetailAction(
  branchId: string,
  medicineId: string,
) {
  return $SERVICE_REPOSITORY.Inventory.getMedicineForecastDetail(branchId, medicineId);
}

export async function recalculateForecastsAction(
  payload: { branchId?: string; medicineId?: string } = {},
) {
  return $SERVICE_REPOSITORY.Inventory.recalculateForecasts(payload);
}

export async function updateMedicineForecastSettingsAction(
  medicineId: string,
  payload: MedicineForecastOverrides,
) {
  return $SERVICE_REPOSITORY.Inventory.updateMedicineForecastSettings(
    medicineId,
    payload,
  );
}

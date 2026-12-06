import { getInventoryService } from "./getInventory.service";
import { getAvailabilityService } from "./getAvailability.service";
import { getBatchesService } from "./getBatches.service";
import { getMovementsService } from "./getMovements.service";
import { createAdjustmentService } from "./createAdjustment.service";
import { getAdjustmentsService, removeStockService } from "./removeStock.service";
import { resetInventoryService } from "./resetInventory.service";
import { getLowStockAlertsService } from "./getLowStockAlerts.service";
import { getExpiryAlertsService } from "./getExpiryAlerts.service";
import { getDeadStockAlertsService } from "./getDeadStockAlerts.service";
import {
  getForecastsService,
  getForecastSummaryService,
  getMedicineForecastDetailService,
  recalculateForecastsService,
  updateMedicineForecastSettingsService,
} from "./forecasting.service";
import {
  approveTransferService,
  cancelTransferService,
  completeTransferService,
  dispatchTransferService,
  getTransferByIdService,
  getTransfersService,
  receiveTransferService,
  rejectTransferService,
  requestTransferService,
  resolveTransferDiscrepancyService,
  submitDraftTransferService,
  updateStockThresholdService,
} from "./transfers.service";

export const InventoryRepo = {
  getInventory: getInventoryService,
  getAvailability: getAvailabilityService,
  getBatches: getBatchesService,
  getMovements: getMovementsService,
  createAdjustment: createAdjustmentService,
  removeStock: removeStockService,
  getAdjustments: getAdjustmentsService,
  resetInventory: resetInventoryService,
  getLowStockAlerts: getLowStockAlertsService,
  getExpiryAlerts: getExpiryAlertsService,
  getDeadStockAlerts: getDeadStockAlertsService,
  getForecasts: getForecastsService,
  getForecastSummary: getForecastSummaryService,
  getMedicineForecastDetail: getMedicineForecastDetailService,
  recalculateForecasts: recalculateForecastsService,
  updateMedicineForecastSettings: updateMedicineForecastSettingsService,
  getTransfers: getTransfersService,
  getTransferById: getTransferByIdService,
  requestTransfer: requestTransferService,
  submitDraftTransfer: submitDraftTransferService,
  approveTransfer: approveTransferService,
  dispatchTransfer: dispatchTransferService,
  receiveTransfer: receiveTransferService,
  resolveTransferDiscrepancy: resolveTransferDiscrepancyService,
  cancelTransfer: cancelTransferService,
  completeTransfer: completeTransferService,
  rejectTransfer: rejectTransferService,
  updateStockThreshold: updateStockThresholdService,
};

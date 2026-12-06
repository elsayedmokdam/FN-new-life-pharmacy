import { getInventoryService } from "./getInventory.service";
import { getAvailabilityService } from "./getAvailability.service";
import { getBatchesService } from "./getBatches.service";
import { getMovementsService } from "./getMovements.service";
import { createAdjustmentService } from "./createAdjustment.service";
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
  completeTransferService,
  getTransfersService,
  rejectTransferService,
  requestTransferService,
  updateStockThresholdService,
} from "./transfers.service";

export const InventoryRepo = {
  getInventory: getInventoryService,
  getAvailability: getAvailabilityService,
  getBatches: getBatchesService,
  getMovements: getMovementsService,
  createAdjustment: createAdjustmentService,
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
  requestTransfer: requestTransferService,
  approveTransfer: approveTransferService,
  completeTransfer: completeTransferService,
  rejectTransfer: rejectTransferService,
  updateStockThreshold: updateStockThresholdService,
};

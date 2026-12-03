import { getPurchasesService } from "./getPurchases.service";
import { getPurchaseService } from "./getPurchase.service";
import { createPurchaseService } from "./createPurchase.service";
import { updatePurchaseService } from "./updatePurchase.service";
import { approvePurchaseService } from "./approvePurchase.service";
import { rejectPurchaseService } from "./rejectPurchase.service";
import { cancelPurchaseService } from "./cancelPurchase.service";
import { createOcrJobService } from "./createOcrJob.service";
import { getOcrJobService } from "./getOcrJob.service";
import {
  approvePurchaseReturnService,
  createPurchaseReturnService,
  getPurchaseReturnsService,
  getSupplierCreditsService,
  rejectPurchaseReturnService,
  verifyPurchaseReturnService,
} from "./purchaseReturns.service";

export const PurchasesRepo = {
  getPurchases: getPurchasesService,
  getPurchase: getPurchaseService,
  createPurchase: createPurchaseService,
  updatePurchase: updatePurchaseService,
  approvePurchase: approvePurchaseService,
  rejectPurchase: rejectPurchaseService,
  cancelPurchase: cancelPurchaseService,
  createOcrJob: createOcrJobService,
  getOcrJob: getOcrJobService,
  verifyPurchaseReturn: verifyPurchaseReturnService,
  getPurchaseReturns: getPurchaseReturnsService,
  createPurchaseReturn: createPurchaseReturnService,
  approvePurchaseReturn: approvePurchaseReturnService,
  rejectPurchaseReturn: rejectPurchaseReturnService,
  getSupplierCredits: getSupplierCreditsService,
};

import { getSuppliersService } from "./getSuppliers.service";
import { createSupplierService } from "./createSupplier.service";
import { updateSupplierService } from "./updateSupplier.service";
import {
  getSupplierFinancialSummaryService,
  getSupplierLedgerService,
  recordSupplierPaymentService,
  reverseSupplierPaymentService,
} from "./supplierLedger.service";

export const SuppliersRepo = {
  getSuppliers: getSuppliersService,
  createSupplier: createSupplierService,
  updateSupplier: updateSupplierService,
  getFinancialSummary: getSupplierFinancialSummaryService,
  getLedger: getSupplierLedgerService,
  recordPayment: recordSupplierPaymentService,
  reversePayment: reverseSupplierPaymentService,
};

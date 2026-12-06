import { getSalesService } from "./getSales.service";
import { getSaleService } from "./getSale.service";
import { createSaleService } from "./createSale.service";
import { getSalesReturnsService } from "./getSalesReturns.service";
import { createSalesReturnService } from "./createSalesReturn.service";
import { posScanBarcodeService } from "./posScanBarcode.service";
import { posIdentifyImageService } from "./posIdentifyImage.service";
import { posSmartSearchService } from "./posSmartSearch.service";
import {
  getReturnInspectionsService,
  resolveReturnInspectionService,
  verifySalesReturnService,
} from "./salesReturnInspection.service";
import { searchReturnableSalesService } from "./searchReturnableSales.service";

export const SalesRepo = {
  getSales: getSalesService,
  getSale: getSaleService,
  createSale: createSaleService,
  posScanBarcode: posScanBarcodeService,
  posIdentifyImage: posIdentifyImageService,
  posSmartSearch: posSmartSearchService,
  getSalesReturns: getSalesReturnsService,
  createSalesReturn: createSalesReturnService,
  searchReturnableSales: searchReturnableSalesService,
  verifySalesReturn: verifySalesReturnService,
  getReturnInspections: getReturnInspectionsService,
  resolveReturnInspection: resolveReturnInspectionService,
};

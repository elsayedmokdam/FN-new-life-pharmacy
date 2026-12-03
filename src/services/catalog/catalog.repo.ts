import {
  confirmLinkCatalogMedicineService,
  importReferenceCatalogService,
  scanCatalogBarcodeService,
  searchCatalogService,
} from "./catalog.service";

export const CatalogRepo = {
  searchCatalog: searchCatalogService,
  scanBarcode: scanCatalogBarcodeService,
  confirmLink: confirmLinkCatalogMedicineService,
  importCatalog: importReferenceCatalogService,
};

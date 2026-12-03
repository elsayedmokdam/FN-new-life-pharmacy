import { getMedicinesService } from "./getMedicines.service";
import { lookupMedicinesService } from "./lookupMedicines.service";
import { getMedicineService } from "./getMedicine.service";
import { createMedicineService } from "./createMedicine.service";
import { updateMedicineService } from "./updateMedicine.service";
import { archiveMedicineService } from "./archiveMedicine.service";
import { addMedicineBarcodeService } from "./addMedicineBarcode.service";
import { updateMedicineBarcodeService } from "./updateMedicineBarcode.service";
import { deleteMedicineBarcodeService } from "./deleteMedicineBarcode.service";
import { scanMedicineBarcodeService } from "./scanMedicineBarcode.service";
import { searchBarcodesService } from "./searchBarcodes.service";
import { lookupByBarcodeService } from "./lookupByBarcode.service";
import { parseBarcodeService } from "./parseBarcode.service";
import { importMedicineCatalogService } from "./importMedicineCatalog.service";
import { verifyMedicineService } from "./verifyMedicine.service";

export const MedicinesRepo = {
  getMedicines: getMedicinesService,
  lookupMedicines: lookupMedicinesService,
  lookupByBarcode: lookupByBarcodeService,
  scanBarcode: scanMedicineBarcodeService,
  searchBarcodes: searchBarcodesService,
  parseBarcode: parseBarcodeService,
  getMedicine: getMedicineService,
  createMedicine: createMedicineService,
  updateMedicine: updateMedicineService,
  archiveMedicine: archiveMedicineService,
  verifyMedicine: verifyMedicineService,
  importCatalog: importMedicineCatalogService,
  addMedicineBarcode: addMedicineBarcodeService,
  updateMedicineBarcode: updateMedicineBarcodeService,
  deleteMedicineBarcode: deleteMedicineBarcodeService,
};

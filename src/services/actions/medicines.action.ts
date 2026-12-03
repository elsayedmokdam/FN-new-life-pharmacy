"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import { invalidIdResult, isObjectId } from "../utils/helpers/validators";
import type { ListParams } from "../types/api_interface";
import type { MedicineStatus } from "../types/enums";
import type {
  AddBarcodePayload,
  CreateMedicinePayload,
  MedicineDataSource,
  MedicineRegistrationStatus,
  MedicineVerificationStatus,
  UpdateBarcodePayload,
  UpdateMedicinePayload,
} from "../types/medicine_interface";

export async function getMedicinesAction(
  params: ListParams & { barcode?: string; dosageForm?: string; status?: string } = {},
) {
  return $SERVICE_REPOSITORY.Medicines.getMedicines(params);
}

export async function lookupMedicinesAction(params: {
  barcode?: string;
  q?: string;
  branchId?: string;
  limit?: string | number;
  includeArchived?: boolean | "true" | "false";
} = {}) {
  return $SERVICE_REPOSITORY.Medicines.lookupMedicines(params);
}

export async function lookupByBarcodeAction(code: string, branchId?: string) {
  return $SERVICE_REPOSITORY.Medicines.lookupByBarcode(code, branchId);
}

export async function scanMedicineBarcodeAction(
  barcode: string,
  branchId?: string,
) {
  return $SERVICE_REPOSITORY.Medicines.scanBarcode(barcode, branchId);
}

export async function searchBarcodesAction(params: {
  q: string;
  branchId?: string;
  includeCatalog?: boolean;
  limit?: number;
}) {
  return $SERVICE_REPOSITORY.Medicines.searchBarcodes(params);
}

export async function parseBarcodeAction(barcode: string) {
  return $SERVICE_REPOSITORY.Medicines.parseBarcode(barcode);
}

export async function getMedicineAction(id: string) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Medicines.getMedicine(id);
}

export async function createMedicineAction(payload: CreateMedicinePayload) {
  return $SERVICE_REPOSITORY.Medicines.createMedicine(payload);
}

export async function updateMedicineAction(
  id: string,
  payload: UpdateMedicinePayload,
) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Medicines.updateMedicine(id, payload);
}

export async function archiveMedicineAction(id: string, status: MedicineStatus) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Medicines.archiveMedicine(id, status);
}

export async function verifyMedicineAction(
  id: string,
  payload: {
    verificationStatus?: MedicineVerificationStatus;
    registrationNumber?: string;
    registrationStatus?: MedicineRegistrationStatus;
    dataSource?: MedicineDataSource;
  },
) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Medicines.verifyMedicine(id, payload);
}

export async function importMedicineCatalogAction(formData: FormData) {
  return $SERVICE_REPOSITORY.Medicines.importCatalog(formData);
}

export async function addMedicineBarcodeAction(
  id: string,
  input: string | AddBarcodePayload,
) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Medicines.addMedicineBarcode(id, input);
}

export async function updateMedicineBarcodeAction(
  id: string,
  barcodeId: string,
  payload: UpdateBarcodePayload,
) {
  if (!isObjectId(id) || !isObjectId(barcodeId)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Medicines.updateMedicineBarcode(
    id,
    barcodeId,
    payload,
  );
}

export async function deleteMedicineBarcodeAction(
  id: string,
  barcodeId: string,
) {
  if (!isObjectId(id) || !isObjectId(barcodeId)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Medicines.deleteMedicineBarcode(id, barcodeId);
}

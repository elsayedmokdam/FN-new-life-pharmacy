"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import type { ListParams } from "../types/api_interface";
import type { ConfirmLinkCatalogPayload } from "../types/catalog_interface";

export async function searchCatalogAction(
  params: ListParams & {
    barcode?: string;
    hasBarcode?: string;
    hasDuplicateBarcode?: string;
  } = {},
) {
  return $SERVICE_REPOSITORY.Catalog.searchCatalog(params);
}

export async function scanCatalogBarcodeAction(
  barcode: string,
  branchId?: string,
) {
  return $SERVICE_REPOSITORY.Catalog.scanBarcode(barcode, branchId);
}

export async function confirmLinkCatalogMedicineAction(
  payload: ConfirmLinkCatalogPayload,
) {
  return $SERVICE_REPOSITORY.Catalog.confirmLink(payload);
}

export async function importReferenceCatalogAction(formData: FormData) {
  return $SERVICE_REPOSITORY.Catalog.importCatalog(formData);
}

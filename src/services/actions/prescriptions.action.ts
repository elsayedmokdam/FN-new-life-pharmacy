"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import { invalidIdResult, isObjectId } from "../utils/helpers/validators";
import type { PrescriptionReviewedHeader } from "../types/prescription_interface";
import type { SaleUnit } from "../types/enums";

export async function scanPrescriptionAction(formData: FormData) {
  return $SERVICE_REPOSITORY.Prescriptions.scan(formData);
}

export async function getPrescriptionScanAction(id: string) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Prescriptions.get(id);
}

export async function reviewPrescriptionAction(
  id: string,
  payload: {
    reviewedHeader?: Partial<PrescriptionReviewedHeader>;
    items: Array<{
      lineId: string;
      selectedMedicineId?: string | null;
      editedMedicineName?: string | null;
      editedDosageInstructions?: string | null;
      approvedQuantity?: number | null;
      approvedSaleUnit?: SaleUnit;
      approvedForInvoice?: boolean;
    }>;
  },
) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Prescriptions.review(id, payload);
}

export async function confirmPrescriptionAction(
  id: string,
  payload?: {
    items?: Array<{
      lineId: string;
      selectedMedicineId: string;
      approvedQuantity: number;
      approvedSaleUnit?: SaleUnit;
      approvedForInvoice: true;
    }>;
  },
) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Prescriptions.confirm(id, payload);
}

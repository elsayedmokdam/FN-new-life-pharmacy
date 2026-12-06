import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type {
  ConfirmPrescriptionPayload,
  PrescriptionReviewedHeader,
  PrescriptionScanRecord,
} from "../types/prescription_interface";
import type { SaleUnit } from "../types/enums";

export const scanPrescriptionService = async (
  formData: FormData,
): Promise<HttpResult<ApiResponse<PrescriptionScanRecord>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<PrescriptionScanRecord>>(
    `${BASE_URL}/prescriptions/scan`,
    formData,
    { requiredAuthToken: true, token },
  );
};

export const getPrescriptionScanService = async (
  id: string,
): Promise<HttpResult<ApiResponse<PrescriptionScanRecord>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<PrescriptionScanRecord>>(
    `${BASE_URL}/prescriptions/${id}`,
    { requiredAuthToken: true, token },
  );
};

export const reviewPrescriptionService = async (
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
): Promise<HttpResult<ApiResponse<PrescriptionScanRecord>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<PrescriptionScanRecord>>(
    `${BASE_URL}/prescriptions/${id}/review`,
    payload,
    { requiredAuthToken: true, token },
  );
};

export const confirmPrescriptionService = async (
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
): Promise<HttpResult<ApiResponse<ConfirmPrescriptionPayload>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<ConfirmPrescriptionPayload>>(
    `${BASE_URL}/prescriptions/${id}/confirm`,
    payload ?? {},
    { requiredAuthToken: true, token },
  );
};

export const PrescriptionsRepo = {
  scan: scanPrescriptionService,
  get: getPrescriptionScanService,
  review: reviewPrescriptionService,
  confirm: confirmPrescriptionService,
};

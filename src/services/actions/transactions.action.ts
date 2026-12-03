"use server";

import {
  verifyTransactionStatusService,
  type TransactionStatusType,
} from "../transactions/verifyTransactionStatus.service";

export async function verifyTransactionStatusAction(params: {
  type: TransactionStatusType;
  idempotencyKey: string;
}) {
  return verifyTransactionStatusService(params);
}

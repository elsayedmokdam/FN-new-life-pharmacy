"use server";

import { cookies } from "next/headers";
import { isObjectId } from "../utils/helpers/validators";

export async function setSelectedBranchAction(branchId: string) {
  const store = await cookies();
  if (!branchId || !isObjectId(branchId)) {
    store.delete("branchId");
    return;
  }
  store.set("branchId", branchId, {
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
    sameSite: "lax",
  });
}

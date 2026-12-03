import { cookies } from "next/headers";
import { isObjectId } from "@/services/utils/helpers/validators";
import type { BranchSummary } from "@/services/types/auth_interface";
import type { RoleType } from "@/services/types/enums";

/** Reads the `branchId` cookie on the server, validated against the user's branches. */
export async function getSelectedBranchId(
  role?: RoleType | string,
  branches: BranchSummary[] = [],
): Promise<string> {
  const raw = (await cookies()).get("branchId")?.value ?? "";
  const valid = isObjectId(raw) && branches.some((b) => b._id === raw);

  if (role === "staff") {
    const active = branches.filter((b) => b.status === "active");
    if (valid && active.some((b) => b._id === raw)) return raw;
    return active[0]?._id ?? branches[0]?._id ?? "";
  }
  if (role === "owner") {
    return valid ? raw : "";
  }
  return "";
}

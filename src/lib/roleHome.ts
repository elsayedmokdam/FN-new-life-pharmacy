import type { RoleType } from "@/services/types/enums";

export function roleHome(role?: RoleType | string | null): string {
  if (role === "super_admin") return "/admin/dashboard";
  if (role === "owner") return "/owner/dashboard";
  if (role === "staff") return "/staff/dashboard";
  return "/signin";
}

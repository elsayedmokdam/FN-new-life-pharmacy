import type { BranchStatus, UserStatus } from "./enums";
import type { StaffPermissions } from "./auth_interface";
import type { ActivityLogItem } from "./notification_interface";

export interface StaffMember {
  _id: string;
  fullName: string;
  email: string;
  phone?: string;
  status: UserStatus;
  branches: Array<{
    _id: string;
    name: string;
    address?: string;
    status?: BranchStatus;
  }>;
  permissions: StaffPermissions;
  lastLoginAt?: string;
  createdAt?: string;
}

export interface StaffDetail extends StaffMember {
  recentActivity: ActivityLogItem[];
}

export interface CreateStaffPayload {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
  confirmPassword: string;
  branchIds: string[];
  permissions?: Partial<StaffPermissions>;
}

export interface UpdateStaffPayload {
  fullName?: string;
  email?: string;
  phone?: string;
  branchIds?: string[];
  permissions?: Partial<StaffPermissions>;
}

export interface ResetStaffPasswordPayload {
  newPassword: string;
  confirmPassword: string;
}

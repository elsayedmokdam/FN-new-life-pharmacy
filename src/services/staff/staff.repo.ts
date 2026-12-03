import { getStaffListService } from "./getStaffList.service";
import { getStaffMemberService } from "./getStaffMember.service";
import { createStaffService } from "./createStaff.service";
import { updateStaffService } from "./updateStaff.service";
import { setStaffStatusService } from "./setStaffStatus.service";
import { resetStaffPasswordService } from "./resetStaffPassword.service";

export const StaffRepo = {
  getStaffList: getStaffListService,
  getStaffMember: getStaffMemberService,
  createStaff: createStaffService,
  updateStaff: updateStaffService,
  setStaffStatus: setStaffStatusService,
  resetStaffPassword: resetStaffPasswordService,
};

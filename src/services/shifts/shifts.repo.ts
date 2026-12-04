import { getCurrentShiftService } from "./getCurrentShift.service";
import { openShiftService } from "./openShift.service";
import { getShiftsService } from "./getShifts.service";
import { getShiftService } from "./getShift.service";
import { getHandoversService } from "./getHandovers.service";
import { addCashMovementService } from "./addCashMovement.service";
import { handoverShiftService } from "./handoverShift.service";
import {
  createShiftScheduleService,
  deactivateShiftScheduleService,
  excuseShiftAttendanceService,
  listShiftAttendanceService,
  listShiftSchedulesService,
  updateShiftScheduleService,
} from "./shiftSchedule.service";

export const ShiftsRepo = {
  getCurrentShift: getCurrentShiftService,
  openShift: openShiftService,
  getShifts: getShiftsService,
  getShift: getShiftService,
  getHandovers: getHandoversService,
  addCashMovement: addCashMovementService,
  handoverShift: handoverShiftService,
  listSchedules: listShiftSchedulesService,
  createSchedule: createShiftScheduleService,
  updateSchedule: updateShiftScheduleService,
  deactivateSchedule: deactivateShiftScheduleService,
  listAttendance: listShiftAttendanceService,
  excuseAttendance: excuseShiftAttendanceService,
};

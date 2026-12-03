import { getCurrentShiftService } from "./getCurrentShift.service";
import { openShiftService } from "./openShift.service";
import { getShiftsService } from "./getShifts.service";
import { getShiftService } from "./getShift.service";
import { getHandoversService } from "./getHandovers.service";
import { addCashMovementService } from "./addCashMovement.service";
import { handoverShiftService } from "./handoverShift.service";

export const ShiftsRepo = {
  getCurrentShift: getCurrentShiftService,
  openShift: openShiftService,
  getShifts: getShiftsService,
  getShift: getShiftService,
  getHandovers: getHandoversService,
  addCashMovement: addCashMovementService,
  handoverShift: handoverShiftService,
};

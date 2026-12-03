import { getOwnersService } from "./getOwners.service";
import { getOwnerService } from "./getOwner.service";
import { createOwnerService } from "./createOwner.service";
import { updateOwnerService } from "./updateOwner.service";
import { setOwnerStatusService } from "./setOwnerStatus.service";

export const OwnersRepo = {
  getOwners: getOwnersService,
  getOwner: getOwnerService,
  createOwner: createOwnerService,
  updateOwner: updateOwnerService,
  setOwnerStatus: setOwnerStatusService,
};

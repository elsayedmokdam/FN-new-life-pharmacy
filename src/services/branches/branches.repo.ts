import { getBranchesService } from "./getBranches.service";
import { getBranchService } from "./getBranch.service";
import { compareBranchesService } from "./compareBranches.service";
import { createBranchService } from "./createBranch.service";
import { updateBranchService } from "./updateBranch.service";
import { setBranchStatusService } from "./setBranchStatus.service";

export const BranchesRepo = {
  getBranches: getBranchesService,
  getBranch: getBranchService,
  compareBranches: compareBranchesService,
  createBranch: createBranchService,
  updateBranch: updateBranchService,
  setBranchStatus: setBranchStatusService,
};

import { getSuppliersService } from "./getSuppliers.service";
import { createSupplierService } from "./createSupplier.service";
import { updateSupplierService } from "./updateSupplier.service";

export const SuppliersRepo = {
  getSuppliers: getSuppliersService,
  createSupplier: createSupplierService,
  updateSupplier: updateSupplierService,
};

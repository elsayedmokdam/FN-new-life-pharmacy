import * as AuthSchemas from "./auth.schemas";
import * as AdminSchemas from "./admin.schemas";
import * as PharmacySchemas from "./pharmacy.schemas";

export const $SCHEMAS_REPOSITORY = {
  Auth: AuthSchemas,
  Admin: AdminSchemas,
  Pharmacy: PharmacySchemas,
};

export default $SCHEMAS_REPOSITORY;

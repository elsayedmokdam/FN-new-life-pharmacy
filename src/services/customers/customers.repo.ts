import { getCustomersService } from "./getCustomers.service";
import { createCustomerService } from "./createCustomer.service";
import { updateCustomerService } from "./updateCustomer.service";
import { getCustomerSalesService } from "./getCustomerSales.service";
import {
  adjustCustomerBalanceService,
  getCustomerLedgerService,
  recordCustomerCollectionService,
} from "./customerLedger.service";

export const CustomersRepo = {
  getCustomers: getCustomersService,
  createCustomer: createCustomerService,
  updateCustomer: updateCustomerService,
  getCustomerSales: getCustomerSalesService,
  getCustomerLedger: getCustomerLedgerService,
  recordCustomerCollection: recordCustomerCollectionService,
  adjustCustomerBalance: adjustCustomerBalanceService,
};

import {
  approveEmployeeAdjustmentService,
  createEmployeeAdjustmentService,
  getEmployeeStatementService,
  listEmployeeAdjustmentsService,
  listEmployeePayrollOverviewService,
  recordPayrollPaymentService,
  rejectEmployeeAdjustmentService,
  reverseEmployeeAdjustmentService,
  upsertEmployeeSalaryService,
} from "./payroll.service";

export const PayrollRepo = {
  listOverview: listEmployeePayrollOverviewService,
  upsertSalary: upsertEmployeeSalaryService,
  getStatement: getEmployeeStatementService,
  recordPayment: recordPayrollPaymentService,
  listAdjustments: listEmployeeAdjustmentsService,
  createAdjustment: createEmployeeAdjustmentService,
  approveAdjustment: approveEmployeeAdjustmentService,
  rejectAdjustment: rejectEmployeeAdjustmentService,
  reverseAdjustment: reverseEmployeeAdjustmentService,
};

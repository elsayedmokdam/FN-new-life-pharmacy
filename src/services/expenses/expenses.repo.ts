import { getExpenseCategoriesService } from "./getExpenseCategories.service";
import { createExpenseCategoryService } from "./createExpenseCategory.service";
import { updateExpenseCategoryService } from "./updateExpenseCategory.service";
import { getExpensesService } from "./getExpenses.service";
import { createExpenseService } from "./createExpense.service";
import { updateExpenseService } from "./updateExpense.service";
import { voidExpenseService } from "./voidExpense.service";

export const ExpensesRepo = {
  getCategories: getExpenseCategoriesService,
  createCategory: createExpenseCategoryService,
  updateCategory: updateExpenseCategoryService,
  getExpenses: getExpensesService,
  createExpense: createExpenseService,
  updateExpense: updateExpenseService,
  voidExpense: voidExpenseService,
};

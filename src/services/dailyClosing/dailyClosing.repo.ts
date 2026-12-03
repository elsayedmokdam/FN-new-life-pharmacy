import {
  createDailyClosingService,
  getDailyClosingService,
  getDailyClosingsService,
  previewDailyClosingService,
  reopenDailyClosingService,
} from "./dailyClosing.service";

export const DailyClosingRepo = {
  preview: previewDailyClosingService,
  list: getDailyClosingsService,
  create: createDailyClosingService,
  get: getDailyClosingService,
  reopen: reopenDailyClosingService,
};

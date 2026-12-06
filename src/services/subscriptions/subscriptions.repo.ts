import { getPlansService } from "./getPlans.service";
import { createPlanService } from "./createPlan.service";
import { updatePlanService } from "./updatePlan.service";
import { getMySubscriptionService } from "./getMySubscription.service";
import { getSubscriptionsService } from "./getSubscriptions.service";
import { getCashCollectionsService } from "./getCashCollections.service";
import { createSubscriptionService } from "./createSubscription.service";
import { renewSubscriptionService } from "./renewSubscription.service";
import { setSubscriptionStatusService } from "./setSubscriptionStatus.service";
import { syncPlanSubscribersService } from "./syncPlanSubscribers.service";

export const SubscriptionsRepo = {
  getPlans: getPlansService,
  createPlan: createPlanService,
  updatePlan: updatePlanService,
  syncPlanSubscribers: syncPlanSubscribersService,
  getMySubscription: getMySubscriptionService,
  getSubscriptions: getSubscriptionsService,
  getCashCollections: getCashCollectionsService,
  createSubscription: createSubscriptionService,
  renewSubscription: renewSubscriptionService,
  setSubscriptionStatus: setSubscriptionStatusService,
};

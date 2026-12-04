import {
  cancelDeliveryService,
  createDeliveryPersonService,
  listAssignableDeliveryPersonnelService,
  listDeliveryPersonnelService,
  listPendingDeliveriesService,
  reconcileDeliveryCollectionService,
  toggleDeliveryPersonStatusService,
  updateDeliveryPersonService,
  updateDeliveryStatusService,
} from "./delivery.service";

export const DeliveryRepo = {
  listPersonnel: listDeliveryPersonnelService,
  listAssignable: listAssignableDeliveryPersonnelService,
  createPerson: createDeliveryPersonService,
  updatePerson: updateDeliveryPersonService,
  toggleStatus: toggleDeliveryPersonStatusService,
  listPendingDeliveries: listPendingDeliveriesService,
  updateDeliveryStatus: updateDeliveryStatusService,
  reconcileDeliveryCollection: reconcileDeliveryCollectionService,
  cancelDelivery: cancelDeliveryService,
};

import {
  cancelDeliveryService,
  createDeliveryPersonService,
  dispatchDeliveryService,
  failOrReturnDeliveryService,
  listAssignableDeliveryPersonnelService,
  listDeliveryPersonnelService,
  listPendingDeliveriesService,
  reconcileDeliveryCollectionService,
  reverseDeliveryCollectionService,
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
  dispatchDelivery: dispatchDeliveryService,
  updateDeliveryStatus: updateDeliveryStatusService,
  reconcileDeliveryCollection: reconcileDeliveryCollectionService,
  reverseDeliveryCollection: reverseDeliveryCollectionService,
  failOrReturnDelivery: failOrReturnDeliveryService,
  cancelDelivery: cancelDeliveryService,
};

import { logAudit } from '../services/audit.service.js';
import {
  createShipmentForOrder,
  getShipment,
  getShippingOrder,
  listShipments,
  listShippingOrders,
  transitionShipment,
  updateShipmentDetails
} from '../services/shipping.service.js';

export async function adminListShipments(req, res) {
  const result = await listShipments(req.query);
  res.json({ success: true, data: result.items, pagination: result.pagination });
}

export async function adminListShippingOrders(req, res) {
  const result = await listShippingOrders(req.query);
  res.json({ success: true, data: result.items, pagination: result.pagination });
}

export async function adminGetShippingOrder(req, res) {
  const order = await getShippingOrder(req.params.identifier);
  res.json({ success: true, data: order });
}

export async function adminGetShipment(req, res) {
  const shipment = await getShipment(req.params.identifier);
  res.json({ success: true, data: shipment });
}

export async function adminCreateShipment(req, res) {
  const shipment = await createShipmentForOrder(req.params.identifier, req.user, req.body);
  await logAudit(req, { action: 'SHIPMENT_CREATED', entityType: 'SHIPMENT', entityId: shipment._id, entityLabel: shipment.shipmentNumber, newValue: { status: shipment.status, courier: shipment.courier, trackingNumber: shipment.trackingNumber } });
  res.status(201).json({ success: true, data: shipment });
}

export async function adminUpdateShipment(req, res) {
  const shipment = await updateShipmentDetails(req.params.id, req.user, req.body);
  await logAudit(req, { action: 'SHIPMENT_UPDATED', entityType: 'SHIPMENT', entityId: shipment._id, entityLabel: shipment.shipmentNumber, newValue: { status: shipment.status, courier: shipment.courier, trackingNumber: shipment.trackingNumber }, note: req.body.internalNote || '' });
  res.json({ success: true, data: shipment });
}

export async function adminTransitionShipment(req, res) {
  const shipment = await transitionShipment(req.params.id, req.user, req.body.status, req.body.note);
  await logAudit(req, { action: 'SHIPPING_STATUS_CHANGED', entityType: 'SHIPMENT', entityId: shipment._id, entityLabel: shipment.shipmentNumber, newValue: { status: shipment.status }, note: req.body.note || '' });
  res.json({ success: true, data: shipment });
}

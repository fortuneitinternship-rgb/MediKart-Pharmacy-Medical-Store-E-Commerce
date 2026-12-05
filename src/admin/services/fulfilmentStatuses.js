/*
 * Order and delivery workflow shared by the admin Delivery Management screen,
 * the admin Orders table and the delivery partner portal.
 * Keep in sync with backend/app/services/fulfilment.py.
 */

export const FULFILMENT_STATUSES = [
    "Order Placed",
    "Order Confirmed",
    "Packed",
    "Shipped",
    "Out for Delivery",
    "Delivery Failed",
    "Delivered",
    "Cancelled",
    "Returned",
];

// Statuses the admin can move a delivery/order to from each current status.
export const ADMIN_NEXT_STATUSES = {
    "Order Placed": ["Order Confirmed", "Cancelled"],
    "Order Confirmed": ["Packed", "Cancelled"],
    Packed: ["Shipped", "Cancelled"],
    Shipped: ["Out for Delivery", "Delivery Failed"],
    "Out for Delivery": ["Delivered", "Delivery Failed"],
    "Delivery Failed": ["Out for Delivery", "Cancelled"],
    Delivered: ["Returned"],
    Returned: [],
    Cancelled: [],
};

// Only these three statuses are available to delivery partners.
export const PARTNER_STATUSES = ["Shipped", "Out for Delivery", "Delivery Failed"];

export const statusClassName = (status) =>
    String(status || "").toLowerCase().replaceAll(" ", "-");

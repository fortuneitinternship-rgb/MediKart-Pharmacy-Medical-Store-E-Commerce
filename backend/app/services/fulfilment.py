"""
Order fulfilment workflow shared by the customer, admin, delivery partner and
database layers.

Flow (only a customer can create an order):

    Order Placed -> Order Confirmed -> Packed -> Shipped -> Out for Delivery -> Delivered
                                                     \\-> Delivery Failed <-/   (can be retried)
    Cancelled is reachable by the customer before packing, and by the admin
    before shipment.

The delivery record is the source of truth. The order status is kept equal to
the delivery status so the customer, admin and delivery screens always agree.
"""

from datetime import datetime, timezone
from typing import Iterable

from sqlalchemy.orm import Session

from app.models.delivery import Delivery
from app.models.delivery_notification import DeliveryNotification
from app.models.delivery_partner import DeliveryPartner
from app.models.notification import Notification
from app.models.order import Order
from app.models.order_item import OrderItem
from app.models.product import Product
from app.services.identifiers import generate_unique_tracking_id


ORDER_PLACED = "Order Placed"
ORDER_CONFIRMED = "Order Confirmed"
PACKED = "Packed"
SHIPPED = "Shipped"
OUT_FOR_DELIVERY = "Out for Delivery"
DELIVERY_FAILED = "Delivery Failed"
DELIVERED = "Delivered"
CANCELLED = "Cancelled"

FULFILMENT_STATUSES = [
    ORDER_PLACED,
    ORDER_CONFIRMED,
    PACKED,
    SHIPPED,
    OUT_FOR_DELIVERY,
    DELIVERY_FAILED,
    DELIVERED,
    CANCELLED,
]

# Admin may move an order forward one step, fail/retry a delivery, or cancel
# while it has not yet left the warehouse.
ADMIN_TRANSITIONS = {
    ORDER_PLACED: {ORDER_CONFIRMED, CANCELLED},
    ORDER_CONFIRMED: {PACKED, CANCELLED},
    PACKED: {SHIPPED, CANCELLED},
    SHIPPED: {OUT_FOR_DELIVERY, DELIVERY_FAILED},
    OUT_FOR_DELIVERY: {DELIVERED, DELIVERY_FAILED},
    DELIVERY_FAILED: {OUT_FOR_DELIVERY, CANCELLED},
    DELIVERED: {},
    CANCELLED: set(),
}

# Delivery partners may only set these three statuses.
PARTNER_STATUSES = {SHIPPED, OUT_FOR_DELIVERY, DELIVERY_FAILED}
PARTNER_TRANSITIONS = {
    PACKED: {SHIPPED},
    SHIPPED: {OUT_FOR_DELIVERY, DELIVERY_FAILED},
    OUT_FOR_DELIVERY: {DELIVERY_FAILED},
    DELIVERY_FAILED: {OUT_FOR_DELIVERY},
}

# Statuses that a delivery partner can see in their queue.
PARTNER_QUEUE_STATUSES = [PACKED, SHIPPED, OUT_FOR_DELIVERY, DELIVERY_FAILED]

# Labels written by earlier versions of the app, mapped to the new workflow.
LEGACY_STATUS_MAP = {
    "Pending": ORDER_PLACED,
    "Confirmed": ORDER_CONFIRMED,
    "Processing": PACKED,
    "Failed": DELIVERY_FAILED,
}

CUSTOMER_MESSAGES = {
    ORDER_PLACED: "We have received your order.",
    ORDER_CONFIRMED: "Your order has been confirmed by MediKart.",
    PACKED: "Your order has been packed and is ready for pickup.",
    SHIPPED: "Your order has been shipped.",
    OUT_FOR_DELIVERY: "Your order is out for delivery.",
    DELIVERY_FAILED: "We could not deliver your order this time. We will try again.",
    DELIVERED: "Your order has been delivered. Thank you for shopping with MediKart.",
    CANCELLED: "Your order has been cancelled.",
}


class FulfilmentError(Exception):
    """Raised when a status change is not allowed. Carries an HTTP status code."""

    def __init__(self, status_code: int, detail: str):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


def allowed_next_statuses(current: str, actor: str) -> set[str]:
    if actor == "admin":
        return set(ADMIN_TRANSITIONS.get(current, set()))
    if actor == "partner":
        return set(PARTNER_TRANSITIONS.get(current, set()))
    return set()


def ensure_delivery(db: Session, order: Order) -> Delivery:
    """Return the delivery for an order, creating it for legacy orders."""
    delivery = db.query(Delivery).filter(Delivery.order_id == order.id).first()
    if delivery is None:
        address = ", ".join(
            part
            for part in (order.address, order.city, order.state, order.pincode)
            if part
        )
        mapped = LEGACY_STATUS_MAP.get(order.status, order.status)
        delivery = Delivery(
            order_id=order.id,
            customer_name=order.customer_name,
            customer_phone=order.phone,
            delivery_address=address,
            tracking_id=generate_unique_tracking_id(db),
            status=mapped if mapped in FULFILMENT_STATUSES else ORDER_PLACED,
        )
        db.add(delivery)
        db.flush()
    return delivery


def _restore_stock(db: Session, order: Order) -> None:
    if not order.stock_reserved:
        return
    items = db.query(OrderItem).filter(OrderItem.order_id == order.id).all()
    for item in items:
        product = (
            db.query(Product)
            .filter(Product.id == item.product_id)
            .with_for_update()
            .first()
        )
        if product is not None:
            product.stock = (product.stock or 0) + item.quantity
    order.stock_reserved = False


def _notify_customer(db: Session, order: Order, target: str) -> None:
    if order.user_id is None:
        return
    db.add(
        Notification(
            user_id=order.user_id,
            title=f"Order {order.order_id}: {target}",
            message=CUSTOMER_MESSAGES.get(target, f"Your order is now {target}."),
            kind="order_status",
            link=f"/orders/{order.order_id}",
            is_read=False,
            created_at=datetime.utcnow(),
        )
    )


def _notify_partners(db: Session, order: Order, delivery: Delivery, target: str) -> None:
    partners: Iterable[DeliveryPartner] = (
        db.query(DeliveryPartner)
        .filter(DeliveryPartner.status == "Approved")
        .all()
    )
    for partner in partners:
        db.add(
            DeliveryNotification(
                delivery_partner_id=partner.id,
                delivery_id=delivery.id,
                title=f"Order {order.order_id}: {target}",
                message=(
                    f"Admin set order {order.order_id} to {target}. "
                    f"Tracking ID: {delivery.tracking_id}."
                ),
                is_read=False,
                created_at=datetime.utcnow(),
            )
        )


def change_status(
    db: Session,
    order: Order,
    delivery: Delivery,
    target: str,
    actor: str,
    partner: DeliveryPartner | None = None,
) -> None:
    """
    Move an order and its delivery to a new status, enforcing the role rules,
    keeping both records in sync, and writing notifications.
    Does not commit: the caller commits so the change is atomic.
    """
    if target not in FULFILMENT_STATUSES:
        raise FulfilmentError(422, f"Unknown status: {target}.")

    # Role check first, so a partner can never set a status they are not
    # allowed to set, even when it equals the current status.
    if actor == "partner" and target not in PARTNER_STATUSES:
        raise FulfilmentError(403, "Delivery partners cannot set this status.")

    current = delivery.status
    if actor == "admin" and target == SHIPPED and delivery.assignment_status != "Accepted":
        raise FulfilmentError(
            409,
            "Assign a delivery partner and wait for acceptance before shipping this order.",
        )
    if target == current:
        return

    if target not in allowed_next_statuses(current, actor):
        raise FulfilmentError(
            409,
            f"Cannot move a delivery from {current} to {target}.",
        )

    if target == CANCELLED:
        _restore_stock(db, order)

    delivery.status = target
    order.status = target

    if target == DELIVERED:
        delivery.delivered_at = datetime.utcnow()
    if target == CANCELLED:
        order.cancelled_at = datetime.now(timezone.utc)

    if partner is not None:
        delivery.delivery_agent_id = partner.id
        delivery.delivery_person = partner.name
        delivery.delivery_phone = partner.phone

    _notify_customer(db, order, target)
    if actor == "admin":
        _notify_partners(db, order, delivery, target)


def customer_cancel_allowed(current_status: str) -> bool:
    return (current_status or "").strip() in {ORDER_PLACED, ORDER_CONFIRMED}

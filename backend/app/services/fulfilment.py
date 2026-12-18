
"""
Order fulfilment workflow shared by the customer, admin, delivery partner and
database layers.

Flow (only a customer can create an order):

    Order Placed -> Order Confirmed -> Packed -> Shipped -> Out for Delivery -> Delivered
                                                     \-> Delivery Failed <-/ (can be retried)

    Cancelled is reachable by the customer before packing, and by the admin
    before shipment.

The delivery record is the source of truth. The order status is kept equal to
the delivery status so the customer, admin and delivery screens always agree.
"""

from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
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

PARTNER_STATUSES = {SHIPPED, OUT_FOR_DELIVERY, DELIVERY_FAILED}

PARTNER_TRANSITIONS = {
    PACKED: {SHIPPED},
    SHIPPED: {OUT_FOR_DELIVERY, DELIVERY_FAILED},
    OUT_FOR_DELIVERY: {DELIVERY_FAILED},
    DELIVERY_FAILED: {OUT_FOR_DELIVERY},
}

PARTNER_QUEUE_STATUSES = [
    PACKED,
    SHIPPED,
    OUT_FOR_DELIVERY,
    DELIVERY_FAILED,
]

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
    DELIVERY_FAILED: (
        "We could not deliver your order this time. We will try again."
    ),
    DELIVERED: (
        "Your order has been delivered. Thank you for shopping with MediKart."
    ),
    CANCELLED: "Your order has been cancelled.",
}


class FulfilmentError(Exception):
    """Raised when a status change is not allowed."""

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


def calculate_delivery_finance(order: Order) -> tuple[float, float]:
    """
    Calculate delivery finance at order placement.

    Payment is the full order amount payable by the customer.
    Trip cost is an estimated operating cost by selected distance tier:
    short=₹20, medium=₹35, long=₹50. Replace these tier rates with
    measured route/fuel costs if the business later stores actual trip data.
    """
    payment = Decimal(str(getattr(order, "total_amount", 0) or 0))
    distance = str(getattr(order, "delivery_distance", "short") or "short").strip().lower()
    trip_rates = {
        "short": Decimal("20.00"),
        "medium": Decimal("35.00"),
        "long": Decimal("50.00"),
    }
    trip_cost = trip_rates.get(distance, Decimal("20.00"))
    return (
        float(payment.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)),
        float(trip_cost.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)),
    )


def ensure_delivery(db: Session, order: Order) -> Delivery:
    """Return the delivery for an order, creating it for legacy orders."""

    delivery = (
        db.query(Delivery)
        .filter(Delivery.order_id == order.id)
        .first()
    )

    payment_amount, trip_cost = calculate_delivery_finance(order)

    if delivery is None:
        address = ", ".join(
            part
            for part in (
                order.address,
                order.city,
                order.state,
                order.pincode,
            )
            if part
        )

        mapped = LEGACY_STATUS_MAP.get(order.status, order.status)

        delivery = Delivery(
            order_id=order.id,
            customer_name=order.customer_name,
            customer_phone=order.phone,
            delivery_address=address,
            tracking_id=generate_unique_tracking_id(db),
            status=(
                mapped
                if mapped in FULFILMENT_STATUSES
                else ORDER_PLACED
            ),
            payment_amount=payment_amount,
            trip_cost=trip_cost,
        )

        db.add(delivery)
        db.flush()
    else:
        # Populate finance for records created before these columns existed.
        if not delivery.payment_amount:
            delivery.payment_amount = payment_amount
        if not delivery.trip_cost:
            delivery.trip_cost = trip_cost

    return delivery


def _restore_stock(db: Session, order: Order) -> None:
    if not order.stock_reserved:
        return

    items = (
        db.query(OrderItem)
        .filter(OrderItem.order_id == order.id)
        .all()
    )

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


def _notify_customer(
    db: Session,
    order: Order,
    target: str,
) -> None:
    if order.user_id is None:
        return

    db.add(
        Notification(
            user_id=order.user_id,
            title=f"Order {order.order_id}: {target}",
            message=CUSTOMER_MESSAGES.get(
                target,
                f"Your order is now {target}.",
            ),
            kind="order_status",
            link=f"/orders/{order.order_id}",
            is_read=False,
            created_at=datetime.utcnow(),
        )
    )


def _notify_partners(
    db: Session,
    order: Order,
    delivery: Delivery,
    target: str,
) -> None:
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


def _assign_available_partner(
    db: Session,
    order: Order,
    delivery: Delivery,
) -> None:
    """
    Assign a currently available approved delivery partner.

    The assignment remains Pending until the partner accepts it.
    """

    if delivery.assigned_partner_id is not None:
        return

    available_partner = (
        db.query(DeliveryPartner)
        .filter(
            DeliveryPartner.status == "Approved",
            DeliveryPartner.availability_status.in_(
                ["Online", "Available"]
            ),
        )
        .order_by(DeliveryPartner.id.asc())
        .first()
    )

    if available_partner is None:
        return

    delivery.assigned_partner_id = available_partner.id
    delivery.assignment_status = "Pending"

    db.add(
        DeliveryNotification(
            delivery_partner_id=available_partner.id,
            delivery_id=delivery.id,
            title="New delivery request",
            message=(
                f"New order {order.order_id} is ready for pickup. "
                f"Please accept or reject this delivery. "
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
    Update order and delivery status together.

    Does not commit. The caller commits the transaction.
    """

    if target not in FULFILMENT_STATUSES:
        raise FulfilmentError(
            422,
            f"Unknown status: {target}.",
        )

    # Partners cannot set admin-only statuses.
    if actor == "partner" and target not in PARTNER_STATUSES:
        raise FulfilmentError(
            403,
            "Delivery partners cannot set this status.",
        )

    current = delivery.status

    # An assigned partner must accept before the admin ships the order.
    if (
        actor == "admin"
        and target == SHIPPED
        and delivery.assigned_partner_id is not None
        and delivery.assignment_status != "Accepted"
    ):
        raise FulfilmentError(
            409,
            "The assigned delivery partner must accept before shipping.",
        )

    if target == current:
        return

    if target not in allowed_next_statuses(current, actor):
        raise FulfilmentError(
            409,
            f"Cannot move a delivery from {current} to {target}.",
        )

    # Automatically assign an available partner when the order is packed.
    if (
        actor == "admin"
        and target == PACKED
        and delivery.assigned_partner_id is None
    ):
        _assign_available_partner(db, order, delivery)

    if target == CANCELLED:
        _restore_stock(db, order)

    # Keep order and delivery statuses synchronized.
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
    return (current_status or "").strip() in {
        ORDER_PLACED,
        ORDER_CONFIRMED,
    }

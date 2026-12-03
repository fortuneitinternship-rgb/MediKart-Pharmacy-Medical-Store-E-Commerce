
from datetime import datetime
from sqlalchemy.orm import Session
from app.models.delivery import Delivery
from app.models.order import Order
from app.services.identifiers import generate_unique_tracking_id


DELIVERY_STATUSES = [
    "Pending",
    "Confirmed",
    "Packed",
    "Shipped",
    "Out for Delivery",
    "Delivered",
    "Failed",
    "Returned",
    "Cancelled",
]

DELIVERY_STATUS_TRANSITIONS = {
    "Pending": {"Confirmed", "Failed", "Cancelled"},
    "Confirmed": {"Packed", "Failed", "Cancelled"},
    "Packed": {"Shipped", "Failed", "Cancelled"},
    "Shipped": {"Out for Delivery", "Failed", "Cancelled"},
    "Out for Delivery": {"Delivered", "Failed", "Cancelled"},
    "Delivered": set(),
    "Failed": {"Returned", "Cancelled"},
    "Returned": set(),
    "Cancelled": set(),
}

ORDER_STATUS_BY_DELIVERY_STATUS = {
    "Confirmed": "Order Confirmed",
    "Packed": "Processing",
    "Shipped": "Shipped",
    "Out for Delivery": "Shipped",
    "Delivered": "Delivered",
    "Cancelled": "Cancelled",
}

DELIVERY_STATUS_BY_ORDER_STATUS = {
    "Pending": "Pending",
    "Order Confirmed": "Confirmed",
    "Processing": "Packed",
    "Shipped": "Shipped",
    "Delivered": "Delivered",
    "Cancelled": "Cancelled",
}


def backfill_missing_deliveries(db: Session) -> int:
    orders = (
        db.query(Order)
        .outerjoin(Delivery, Delivery.order_id == Order.id)
        .filter(Delivery.id.is_(None))
        .all()
    )
    for order in orders:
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
        db.add(
            Delivery(
                order_id=order.id,
                customer_name=order.customer_name,
                customer_phone=order.phone,
                delivery_address=address,
                tracking_id=generate_unique_tracking_id(db),
                status=DELIVERY_STATUS_BY_ORDER_STATUS.get(
                    order.status, "Pending"
                ),
            )
        )
    if orders:
        db.commit()
    return len(orders)


def create_delivery(db: Session, data):
    delivery = Delivery(
        **data.model_dump(),
        tracking_id=generate_unique_tracking_id(db),
        status="Pending"
    )

    db.add(delivery)
    db.commit()
    db.refresh(delivery)

    return delivery


def update_delivery(db: Session, delivery_id: int, data):
    delivery = db.query(Delivery).filter(
        Delivery.id == delivery_id
    ).first()

    if not delivery:
        return None

    updates = data.model_dump(exclude_unset=True)

    if "status" in updates:
        if updates["status"] not in DELIVERY_STATUSES:
            raise ValueError("Invalid delivery status")
        if (
            updates["status"] != delivery.status
            and updates["status"]
            not in DELIVERY_STATUS_TRANSITIONS.get(delivery.status, set())
        ):
            raise ValueError(
                f"Cannot move a delivery from {delivery.status} "
                f"to {updates['status']}."
            )

        if updates["status"] == "Delivered":
            delivery.delivered_at = datetime.utcnow()

        order_status = ORDER_STATUS_BY_DELIVERY_STATUS.get(updates["status"])
        if order_status:
            order = db.query(Order).filter(
                Order.id == delivery.order_id
            ).first()
            if order and order.status not in {"Cancelled", "Delivered"}:
                order.status = order_status

    for key, value in updates.items():
        setattr(delivery, key, value)

    db.commit()
    db.refresh(delivery)

    return delivery

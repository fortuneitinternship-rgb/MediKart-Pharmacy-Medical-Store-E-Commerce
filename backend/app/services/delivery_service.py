from sqlalchemy.orm import Session

from app.models.delivery import Delivery
from app.models.order import Order
from app.services.fulfilment import (
    FULFILMENT_STATUSES,
    ORDER_PLACED,
    FulfilmentError,
    change_status,
    ensure_delivery,
)
from app.services.identifiers import generate_unique_tracking_id


# Kept as a name for the routes and tests that import it.
DELIVERY_STATUSES = FULFILMENT_STATUSES


def backfill_missing_deliveries(db: Session) -> int:
    """Create a delivery record for every order that does not have one yet."""
    orders = db.query(Order).order_by(Order.id.asc()).all()
    created = 0
    for order in orders:
        existing = (
            db.query(Delivery.id)
            .filter(Delivery.order_id == order.id)
            .first()
        )
        ensure_delivery(db, order)
        if existing is None:
            created += 1
    if orders:
        db.commit()
    return created


def create_delivery(db: Session, data):
    delivery = Delivery(
        **data.model_dump(),
        tracking_id=generate_unique_tracking_id(db),
        status=ORDER_PLACED,
    )

    db.add(delivery)
    db.commit()
    db.refresh(delivery)

    return delivery


def update_delivery(db: Session, delivery_id: int, data):
    """Admin update. Status changes go through the shared fulfilment rules."""
    delivery = db.query(Delivery).filter(
        Delivery.id == delivery_id
    ).first()

    if not delivery:
        return None

    updates = data.model_dump(exclude_unset=True)
    new_status = updates.pop("status", None)

    if new_status is not None:
        order = db.query(Order).filter(Order.id == delivery.order_id).first()
        if order is None:
            raise FulfilmentError(404, "Order for this delivery no longer exists.")
        try:
            change_status(db, order, delivery, new_status, actor="admin")
        except FulfilmentError:
            db.rollback()
            raise

    for key, value in updates.items():
        setattr(delivery, key, value)

    db.commit()
    db.refresh(delivery)

    return delivery

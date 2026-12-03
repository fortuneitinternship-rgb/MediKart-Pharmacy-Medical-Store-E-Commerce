from uuid import uuid4

from sqlalchemy.orm import Session

from app.models.delivery import Delivery
from app.models.order import Order


def generate_unique_order_id(db: Session) -> str:
    while True:
        candidate = f"MK{uuid4().hex[:16].upper()}"
        exists = db.query(Order.id).filter(Order.order_id == candidate).first()
        if exists is None:
            return candidate


def generate_unique_tracking_id(db: Session) -> str:
    while True:
        candidate = f"MKD-{uuid4().hex[:16].upper()}"
        exists = (
            db.query(Delivery.id)
            .filter(Delivery.tracking_id == candidate)
            .first()
        )
        if exists is None:
            return candidate

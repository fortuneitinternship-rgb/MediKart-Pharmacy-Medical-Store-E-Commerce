
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import String, func
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin
from app.database.database import get_db
from app.models.delivery import Delivery
from app.models.order import Order
from app.models.user import User
from app.schemas.delivery import (
    DeliveryCreate,
    DeliveryUpdate,
    DeliveryResponse
)
from app.services.delivery_service import (
    create_delivery,
    update_delivery,
    DELIVERY_STATUSES
)

router = APIRouter(
    prefix="/api/admin/deliveries",
    tags=["Delivery Management"]
)


def serialize_delivery(delivery: Delivery, order_number: str | None = None):
    return {
        **DeliveryResponse.model_validate(delivery).model_dump(),
        "order_number": order_number,
    }


@router.post("/", response_model=DeliveryResponse)
def add_delivery(
    data: DeliveryCreate,
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    existing = db.query(Delivery).filter(
        Delivery.order_id == data.order_id
    ).first()

    if existing:
        raise HTTPException(409, "Delivery already exists")

    order = db.query(Order).filter(Order.id == data.order_id).first()
    if not order:
        raise HTTPException(404, "Order not found")

    delivery = create_delivery(
        db,
        DeliveryCreate(
            order_id=order.id,
            customer_name=order.customer_name,
            customer_phone=order.phone,
            delivery_address=", ".join(
                part
                for part in (
                    order.address,
                    order.city,
                    order.state,
                    order.pincode,
                )
                if part
            ),
            delivery_person=data.delivery_person,
            delivery_phone=data.delivery_phone,
            estimated_delivery=data.estimated_delivery,
            notes=data.notes,
        ),
    )
    return serialize_delivery(delivery, order.order_id)


@router.get("/", response_model=list[DeliveryResponse])
def get_deliveries(
    search: str = Query("", max_length=100),
    status: str = Query("", max_length=50),
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    query = db.query(Delivery, Order.order_id).outerjoin(
        Order, Order.id == Delivery.order_id
    )

    if search:
        query = query.filter(
            Delivery.tracking_id.contains(search)
            | Delivery.customer_name.contains(search)
            | Delivery.order_id.cast(String).contains(search)
            | Order.order_id.contains(search)
        )

    if status:
        query = query.filter(Delivery.status == status)

    return [
        serialize_delivery(delivery, order_number)
        for delivery, order_number in query.order_by(
            Delivery.created_at.desc()
        ).all()
    ]


@router.get("/stats")
def delivery_stats(
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    counts = dict(
        db.query(Delivery.status, func.count(Delivery.id))
        .group_by(Delivery.status)
        .all()
    )
    return {
        "total": sum(counts.values()),
        "pending": counts.get("Pending", 0),
        "confirmed": counts.get("Confirmed", 0),
        "packed": counts.get("Packed", 0),
        "shipped": counts.get("Shipped", 0),
        "out_for_delivery": counts.get("Out for Delivery", 0),
        "delivered": counts.get("Delivered", 0),
        "failed": counts.get("Failed", 0),
        "returned": counts.get("Returned", 0),
        "cancelled": counts.get("Cancelled", 0),
        "by_status": [
            {"label": delivery_status, "value": count}
            for delivery_status, count in counts.items()
        ],
    }


@router.get("/statuses")
def get_delivery_statuses(
    current_admin: User = Depends(get_current_admin),
):
    return DELIVERY_STATUSES


@router.get("/{delivery_id}", response_model=DeliveryResponse)
def get_delivery(
    delivery_id: int,
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    delivery = db.query(Delivery).filter(
        Delivery.id == delivery_id
    ).first()

    if not delivery:
        raise HTTPException(404, "Delivery not found")

    order = db.query(Order).filter(Order.id == delivery.order_id).first()
    return serialize_delivery(
        delivery,
        order.order_id if order else None,
    )


@router.patch("/{delivery_id}", response_model=DeliveryResponse)
def edit_delivery(
    delivery_id: int,
    data: DeliveryUpdate,
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    try:
        delivery = update_delivery(db, delivery_id, data)
    except ValueError as error:
        raise HTTPException(400, str(error))

    if not delivery:
        raise HTTPException(404, "Delivery not found")

    order = db.query(Order).filter(Order.id == delivery.order_id).first()
    return serialize_delivery(
        delivery,
        order.order_id if order else None,
    )


@router.delete("/{delivery_id}")
def delete_delivery(
    delivery_id: int,
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    delivery = db.query(Delivery).filter(
        Delivery.id == delivery_id
    ).first()

    if not delivery:
        raise HTTPException(404, "Delivery not found")

    if db.query(Order.id).filter(Order.id == delivery.order_id).first():
        raise HTTPException(
            409,
            "Delivery records linked to an order cannot be deleted.",
        )

    db.delete(delivery)
    db.commit()

    return {"message": "Delivery deleted successfully"}

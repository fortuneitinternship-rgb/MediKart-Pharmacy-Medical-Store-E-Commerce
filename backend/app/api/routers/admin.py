from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin
from app.database.database import get_db
from app.models.category import Category
from app.models.payment import Payment
from app.models.order import Order
from app.models.order_item import OrderItem
from app.models.product import Product
from app.models.user import User
from app.models.delivery import Delivery

router = APIRouter(prefix="/api/admin", tags=["Admin"])


class AdminOrderStatusUpdate(BaseModel):
    status: Literal["Processing", "Shipped", "Delivered", "Cancelled"]


class AdminUserStatusUpdate(BaseModel):
    is_active: bool


def serialize_admin_order(db: Session, order: Order):
    items = (
        db.query(OrderItem)
        .filter(OrderItem.order_id == order.id)
        .all()
    )
    return {
        "id": order.id,
        "order_id": order.order_id,
        "user_id": order.user_id,
        "customer_name": order.customer_name,
        "phone": order.phone,
        "address": order.address,
        "city": order.city,
        "state": order.state,
        "pincode": order.pincode,
        "payment_method": order.payment_method,
        "delivery_type": order.delivery_type,
        "delivery_distance": order.delivery_distance,
        "delivery_time": order.delivery_time,
        "delivery_charge": order.delivery_charge,
        "product_amount": order.product_amount,
        "discount": order.discount,
        "tax_amount": order.tax_amount,
        "platform_fee": order.platform_fee,
        "total_amount": order.total_amount,
        "status": order.status,
        "created_at": order.created_at,
        "items": [
            {
                "id": item.id,
                "product_id": item.product_id,
                "product_name": item.product_name,
                "quantity": item.quantity,
                "price": item.price,
                "total": item.total,
                "image": item.image,
            }
            for item in items
        ],
    }


@router.get("/orders")
def list_admin_orders(
    order_status: str | None = Query(default=None, max_length=50),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    query = db.query(Order)
    if order_status:
        query = query.filter(Order.status == order_status)
    orders = (
        query.order_by(Order.created_at.desc(), Order.id.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return [serialize_admin_order(db, order) for order in orders]


@router.get("/users")
def list_admin_users(
    search: str = Query(default="", max_length=100),
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    query = db.query(User).filter(User.is_admin.is_(False))
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            User.name.ilike(term) | User.email.ilike(term)
        )
    users = query.order_by(User.created_at.desc(), User.id.desc()).all()
    return [
        {
            "id": account.id,
            "name": account.name,
            "email": account.email,
            "phone": account.phone,
            "is_active": account.is_active,
            "is_verified": account.is_verified,
            "created_at": account.created_at,
            "orders_count": db.query(func.count(Order.id))
            .filter(Order.user_id == account.id)
            .scalar()
            or 0,
        }
        for account in users
    ]


@router.patch("/users/{user_id}/status")
def update_admin_user_status(
    user_id: int,
    payload: AdminUserStatusUpdate,
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    account = db.query(User).filter(User.id == user_id).first()
    if account is None or account.is_admin:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer account not found.",
        )
    account.is_active = payload.is_active
    db.commit()
    db.refresh(account)
    return {
        "id": account.id,
        "name": account.name,
        "is_active": account.is_active,
    }


@router.get("/payments")
def list_admin_payments(
    search: str = Query(default="", max_length=100),
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    query = db.query(Payment, Order).join(
        Order, Payment.order_id == Order.id
    )
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            Order.order_id.ilike(term)
            | Payment.transaction_id.ilike(term)
            | Payment.method.ilike(term)
            | Payment.status.ilike(term)
        )
    return [
        {
            "id": payment.id,
            "order_id": order.order_id,
            "customer_name": order.customer_name,
            "amount": payment.amount,
            "method": payment.method,
            "status": payment.status,
            "transaction_id": payment.transaction_id,
            "created_at": payment.created_at,
        }
        for payment, order in query.order_by(
            Payment.created_at.desc(), Payment.id.desc()
        ).all()
    ]


@router.get("/categories")
def list_admin_categories(
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    return db.query(Category).order_by(Category.name).all()


@router.patch("/orders/{order_id}/status")
def update_admin_order_status(
    order_id: str,
    payload: AdminOrderStatusUpdate,
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.order_id == order_id).first()
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found.",
        )

    allowed_transitions = {
        "Order Confirmed": {"Processing", "Cancelled"},
        "Pending": {"Processing", "Cancelled"},
        "Processing": {"Shipped", "Cancelled"},
        "Shipped": {"Delivered"},
        "Delivered": set(),
        "Cancelled": set(),
    }
    if (
        payload.status != order.status
        and payload.status not in allowed_transitions.get(order.status, set())
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot move an order from {order.status} to {payload.status}.",
        )

    was_cancelled = order.status == "Cancelled"
    order.status = payload.status
    delivery_status = {
        "Order Confirmed": "Confirmed",
        "Pending": "Pending",
        "Processing": "Packed",
        "Shipped": "Shipped",
        "Delivered": "Delivered",
        "Cancelled": "Cancelled",
    }.get(payload.status)
    if delivery_status:
        delivery = db.query(Delivery).filter(
            Delivery.order_id == order.id
        ).first()
        if delivery:
            delivery.status = delivery_status
            if delivery_status == "Delivered":
                delivery.delivered_at = func.now()

    if payload.status == "Cancelled" and not was_cancelled and order.stock_reserved:
        items = db.query(OrderItem).filter(OrderItem.order_id == order.id).all()
        for item in items:
            product = (
                db.query(Product)
                .filter(Product.id == item.product_id)
                .with_for_update()
                .first()
            )
            if product is not None:
                product.stock += item.quantity
        order.stock_reserved = False
    db.commit()
    db.refresh(order)
    return serialize_admin_order(db, order)


@router.get("/dashboard")
def admin_dashboard(
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    order_count = db.query(func.count(Order.id)).scalar() or 0
    revenue = (
        db.query(func.coalesce(func.sum(Order.total_amount), 0))
        .filter(Order.status.notin_(["Cancelled", "Refunded"]))
        .scalar()
        or 0
    )
    product_count = (
        db.query(func.count(Product.id))
        .filter(Product.is_active.is_(True))
        .scalar()
        or 0
    )
    low_stock_count = (
        db.query(func.count(Product.id))
        .filter(Product.is_active.is_(True), Product.stock <= 10)
        .scalar()
        or 0
    )
    user_count = (
        db.query(func.count(User.id))
        .filter(User.is_admin.is_(False))
        .scalar()
        or 0
    )
    active_user_count = (
        db.query(func.count(User.id))
        .filter(
            User.is_admin.is_(False),
            User.is_active.is_(True),
        )
        .scalar()
        or 0
    )
    inactive_user_count = user_count - active_user_count
    inactive_product_count = (
        db.query(func.count(Product.id))
        .filter(Product.is_active.is_(False))
        .scalar()
        or 0
    )
    healthy_stock_count = (
        db.query(func.count(Product.id))
        .filter(Product.is_active.is_(True), Product.stock > 10)
        .scalar()
        or 0
    )
    order_status_counts = (
        db.query(Order.status, func.count(Order.id))
        .group_by(Order.status)
        .all()
    )
    revenue_by_status = (
        db.query(Order.status, func.coalesce(func.sum(Order.total_amount), 0))
        .filter(Order.status.notin_(["Cancelled", "Refunded"]))
        .group_by(Order.status)
        .all()
    )
    delivery_status_counts = (
        db.query(Delivery.status, func.count(Delivery.id))
        .group_by(Delivery.status)
        .all()
    )
    return {
        "message": "Welcome to MEDIKART Admin Dashboard",
        "admin_id": current_admin.id,
        "admin_email": current_admin.email,
        "metrics": {
            "orders_count": order_count,
            "gross_sales": round(float(revenue), 2),
            "active_products": product_count,
            "low_stock_products": low_stock_count,
            "users_count": user_count,
            "active_users": active_user_count,
            "inactive_users": inactive_user_count,
            "inactive_products": inactive_product_count,
            "healthy_stock_products": healthy_stock_count,
            "orders_by_status": [
                {"label": order_status or "Unknown", "value": count}
                for order_status, count in order_status_counts
            ],
            "revenue_by_status": [
                {"label": order_status or "Unknown", "value": round(float(total), 2)}
                for order_status, total in revenue_by_status
            ],
            "deliveries_by_status": [
                {"label": delivery_status or "Unknown", "value": count}
                for delivery_status, count in delivery_status_counts
            ],
        },
    }

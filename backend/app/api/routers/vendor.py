from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin
from app.database.database import get_db
from app.models.product import Product
from app.models.user import User
from app.models.vendor_order import VendorOrder


router = APIRouter(prefix="/api/admin/vendor", tags=["Admin Vendor Restock"])

REQUESTED = "Requested"
RECEIVED = "Received"
CANCELLED = "Cancelled"


class VendorOrderCreate(BaseModel):
    product_id: int = Field(ge=1)
    quantity: int = Field(ge=1, le=100000)
    vendor_name: str = Field(min_length=2, max_length=150)
    note: str | None = Field(default=None, max_length=1000)


def serialize_vendor_order(order: VendorOrder) -> dict:
    return {
        "id": order.id,
        "product_id": order.product_id,
        "product_name": order.product_name,
        "vendor_name": order.vendor_name,
        "quantity": order.quantity,
        "note": order.note,
        "status": order.status,
        "created_at": order.created_at,
        "received_at": order.received_at,
    }


@router.get("/low-stock")
def list_low_stock_products(
    threshold: int = Query(default=10, ge=0, le=10000),
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Active products at or below the threshold, with open restock quantity."""
    open_quantities = dict(
        db.query(VendorOrder.product_id, func.coalesce(func.sum(VendorOrder.quantity), 0))
        .filter(VendorOrder.status == REQUESTED)
        .group_by(VendorOrder.product_id)
        .all()
    )
    products = (
        db.query(Product)
        .filter(Product.is_active.is_(True), Product.stock <= threshold)
        .order_by(Product.stock.asc(), Product.name.asc())
        .all()
    )
    return [
        {
            "id": product.id,
            "name": product.name,
            "category": product.category.name if product.category else None,
            "stock": product.stock,
            "image": product.image,
            "open_restock_quantity": int(open_quantities.get(product.id, 0)),
        }
        for product in products
    ]


@router.get("/orders")
def list_vendor_orders(
    status_filter: str | None = Query(default=None, alias="status", max_length=20),
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    query = db.query(VendorOrder)
    if status_filter:
        query = query.filter(VendorOrder.status == status_filter)
    orders = query.order_by(VendorOrder.created_at.desc(), VendorOrder.id.desc()).all()
    return [serialize_vendor_order(order) for order in orders]


@router.post("/orders", status_code=status.HTTP_201_CREATED)
def create_vendor_order(
    payload: VendorOrderCreate,
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(Product.id == payload.product_id).first()
    if product is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Product not found.")

    order = VendorOrder(
        product_id=product.id,
        product_name=product.name,
        vendor_name=payload.vendor_name.strip(),
        quantity=payload.quantity,
        note=(payload.note or "").strip() or None,
        status=REQUESTED,
        requested_by=current_admin.id,
        created_at=datetime.utcnow(),
    )
    db.add(order)
    db.commit()
    db.refresh(order)
    return serialize_vendor_order(order)


@router.patch("/orders/{vendor_order_id}/receive")
def receive_vendor_order(
    vendor_order_id: int,
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Mark a restock as received and add the quantity to product stock."""
    order = (
        db.query(VendorOrder)
        .filter(VendorOrder.id == vendor_order_id)
        .with_for_update()
        .first()
    )
    if order is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Vendor order not found.")
    if order.status != REQUESTED:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"Only a requested restock can be received (current: {order.status}).",
        )

    product = (
        db.query(Product)
        .filter(Product.id == order.product_id)
        .with_for_update()
        .first()
    )
    if product is None:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "The product for this restock no longer exists.",
        )

    product.stock = (product.stock or 0) + order.quantity
    order.status = RECEIVED
    order.received_at = datetime.utcnow()
    db.commit()
    db.refresh(order)
    return serialize_vendor_order(order)


@router.patch("/orders/{vendor_order_id}/cancel")
def cancel_vendor_order(
    vendor_order_id: int,
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    order = db.query(VendorOrder).filter(VendorOrder.id == vendor_order_id).first()
    if order is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Vendor order not found.")
    if order.status != REQUESTED:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"Only a requested restock can be cancelled (current: {order.status}).",
        )
    order.status = CANCELLED
    db.commit()
    db.refresh(order)
    return serialize_vendor_order(order)

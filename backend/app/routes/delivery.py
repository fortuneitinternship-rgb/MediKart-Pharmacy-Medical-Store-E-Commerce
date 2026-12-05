
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi import File, Form, UploadFile, status
from pydantic import BaseModel
from sqlalchemy import String, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin
from app.core.config import settings
from app.core.security import create_access_token, hash_password, verify_password
from app.database.database import get_db
from app.models.delivery import Delivery
from app.models.delivery_partner import DeliveryPartner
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
portal_router = APIRouter(prefix="/api/delivery", tags=["Delivery Partner"])
MAX_DELIVERY_PHOTO_SIZE = 5 * 1024 * 1024
DELIVERY_PHOTO_TYPES = {
    "image/jpeg": (".jpg", lambda content: content.startswith(b"\xff\xd8\xff")),
    "image/png": (".png", lambda content: content.startswith(b"\x89PNG\r\n\x1a\n")),
    "image/webp": (
        ".webp",
        lambda content: content.startswith(b"RIFF") and content[8:12] == b"WEBP",
    ),
}


class DeliveryLoginRequest(BaseModel):
    email: str
    password: str


def serialize_delivery_partner(partner: DeliveryPartner):
    return {
        "id": partner.id,
        "name": partner.name,
        "email": partner.email,
        "phone": partner.phone,
        "address": partner.address,
        "profile_photo": partner.profile_photo,
        "status": partner.status,
    }


@router.get("/registrations")
def get_delivery_registrations(
    status_filter: str = Query("Pending", alias="status", max_length=20),
    search: str = Query("", max_length=100),
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    query = db.query(DeliveryPartner)
    if status_filter.lower() != "all":
        query = query.filter(DeliveryPartner.status == status_filter)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            DeliveryPartner.name.ilike(term)
            | DeliveryPartner.email.ilike(term)
        )
    partners = query.order_by(DeliveryPartner.created_at.desc()).all()
    return [serialize_delivery_partner(partner) for partner in partners]


def update_delivery_registration(
    registration_id: int,
    new_status: str,
    db: Session,
):
    partner = db.query(DeliveryPartner).filter(
        DeliveryPartner.id == registration_id
    ).first()
    if partner is None:
        raise HTTPException(status_code=404, detail="Registration not found.")
    partner.status = new_status
    db.commit()
    db.refresh(partner)
    return serialize_delivery_partner(partner)


@router.post("/registrations/{registration_id}/approve")
def approve_delivery_registration(
    registration_id: int,
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    return update_delivery_registration(registration_id, "Approved", db)


@router.post("/registrations/{registration_id}/reject")
def reject_delivery_registration(
    registration_id: int,
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    return update_delivery_registration(registration_id, "Rejected", db)


@router.post("/registrations/{registration_id}/block")
def block_delivery_registration(
    registration_id: int,
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    return update_delivery_registration(registration_id, "Blocked", db)


@portal_router.post("/register", status_code=status.HTTP_201_CREATED)
async def register_delivery_partner(
    name: str = Form(..., min_length=2, max_length=150),
    email: str = Form(..., min_length=3, max_length=255),
    password: str = Form(..., min_length=8, max_length=72),
    confirm_password: str = Form(..., min_length=8, max_length=72),
    address: str = Form(..., min_length=5, max_length=500),
    phone: str = Form(..., min_length=10, max_length=20),
    photo: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    email = email.strip().lower()
    phone = phone.strip()
    if password != confirm_password:
        raise HTTPException(status_code=422, detail="Password and confirmation do not match.")
    if not phone.isdigit() or len(phone) != 10:
        raise HTTPException(status_code=422, detail="Enter a valid 10-digit phone number.")
    if db.query(DeliveryPartner.id).filter(
        (DeliveryPartner.email == email) | (DeliveryPartner.phone == phone)
    ).first():
        raise HTTPException(
            status_code=409,
            detail="An application with this email or phone number already exists.",
        )

    photo_type = DELIVERY_PHOTO_TYPES.get(photo.content_type or "")
    if photo_type is None:
        raise HTTPException(
            status_code=415,
            detail="Upload a JPEG, PNG, or WebP profile photo.",
        )
    content = await photo.read(MAX_DELIVERY_PHOTO_SIZE + 1)
    extension, matches_signature = photo_type
    if not content or len(content) > MAX_DELIVERY_PHOTO_SIZE:
        raise HTTPException(
            status_code=413 if content else 400,
            detail="Profile photos must be non-empty and 5 MB or smaller.",
        )
    if not matches_signature(content):
        raise HTTPException(
            status_code=415,
            detail="The uploaded file content does not match its image type.",
        )

    photo_directory = settings.UPLOAD_DIR / "delivery" / "profiles"
    photo_directory.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid4().hex}{extension}"
    photo_path = photo_directory / filename
    photo_url = f"/uploads/delivery/profiles/{filename}"
    photo_path.write_bytes(content)
    partner = DeliveryPartner(
        name=name.strip(),
        email=email,
        phone=phone,
        address=address.strip(),
        hashed_password=hash_password(password),
        profile_photo=photo_url,
    )
    db.add(partner)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        photo_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=409,
            detail="An application with this email or phone number already exists.",
        )
    db.refresh(partner)
    return {"message": "Registration submitted. An administrator must approve your account."}


@portal_router.post("/login")
def login_delivery_partner(
    credentials: DeliveryLoginRequest,
    db: Session = Depends(get_db),
):
    partner = db.query(DeliveryPartner).filter(
        DeliveryPartner.email == credentials.email.strip().lower()
    ).first()
    if partner is None or not verify_password(
        credentials.password,
        partner.hashed_password,
    ):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    if partner.status != "Approved":
        raise HTTPException(
            status_code=403,
            detail="Your delivery registration has not been approved.",
        )
    token = create_access_token({
        "sub": f"delivery:{partner.id}",
        "delivery_partner_id": partner.id,
        "token_type": "delivery",
    })
    return {"access_token": token, "token_type": "bearer", "name": partner.name}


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

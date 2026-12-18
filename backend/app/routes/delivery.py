
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi import File, Form, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy import String, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin, oauth2_scheme
from app.core.config import settings
from app.core.security import create_access_token, decode_access_token, hash_password, verify_password
from app.database.database import get_db
from app.models.delivery import Delivery
from app.models.delivery_notification import DeliveryNotification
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
)
from app.services.fulfilment import (
    FULFILMENT_STATUSES,
    ORDER_CONFIRMED,
    ORDER_PLACED,
    DELIVERED,
    CANCELLED,
    DELIVERY_FAILED,
    OUT_FOR_DELIVERY,
    PACKED,
    PARTNER_QUEUE_STATUSES,
    PARTNER_TRANSITIONS,
    SHIPPED,
    FulfilmentError,
    change_status,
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
        "aadhaar_number": f"XXXX-XXXX-{partner.aadhaar_number[-4:]}" if partner.aadhaar_number else None,
        "driving_license_number": f"XXXX-{partner.driving_license_number[-4:]}" if partner.driving_license_number else None,
        "driving_license_expiry": partner.driving_license_expiry,
        "vehicle_number": partner.vehicle_number,
        "vehicle_type": partner.vehicle_type,
        "status": partner.status,
        "availability_status": partner.availability_status,
        "delivery_number": partner.delivery_number,
    }


def get_current_delivery_partner(
    token: str | None = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> DeliveryPartner:
    """Accepts only tokens issued by /api/delivery/login for approved partners."""
    invalid = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Please sign in as an approved delivery partner.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if not token:
        raise invalid
    try:
        payload = decode_access_token(token)
    except Exception:
        raise invalid
    if not payload or payload.get("token_type") != "delivery":
        raise invalid
    partner_id = payload.get("delivery_partner_id")
    if not isinstance(partner_id, int):
        raise invalid
    partner = db.query(DeliveryPartner).filter(
        DeliveryPartner.id == partner_id
    ).first()
    if partner is None:
        raise invalid
    if partner.status != "Approved":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your delivery registration is not approved.",
        )
    return partner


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
    if new_status == "Approved" and partner.delivery_number is None:
        current_max = db.query(func.max(DeliveryPartner.delivery_number)).scalar() or 0
        partner.delivery_number = current_max + 1
    if new_status in {"Rejected", "Blocked"}:
        partner.availability_status = "Offline"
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


@router.delete("/registrations/{registration_id}")
def remove_delivery_registration(
    registration_id: int,
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    partner = db.query(DeliveryPartner).filter(DeliveryPartner.id == registration_id).first()
    if partner is None:
        raise HTTPException(status_code=404, detail="Registration not found.")
    if db.query(Delivery.id).filter(
        (Delivery.assigned_partner_id == partner.id) | (Delivery.delivery_agent_id == partner.id)
    ).first():
        raise HTTPException(status_code=409, detail="This delivery person has linked delivery history and cannot be removed.")
    db.delete(partner)
    db.commit()
    return {"message": "Delivery registration removed."}


@portal_router.post("/register", status_code=status.HTTP_201_CREATED)
async def register_delivery_partner(
    name: str = Form(..., min_length=2, max_length=150),
    email: str = Form(..., min_length=3, max_length=255),
    password: str = Form(..., min_length=8, max_length=72),
    confirm_password: str = Form(..., min_length=8, max_length=72),
    address: str = Form(..., min_length=5, max_length=500),
    phone: str = Form(..., min_length=10, max_length=20),
    aadhaar_number: str | None = Form(..., min_length=12, max_length=12),
    driving_license_number: str | None = Form(..., min_length=5, max_length=30),
    driving_license_expiry: str | None = Form(..., min_length=4, max_length=20),
    vehicle_number: str | None = Form(..., min_length=4, max_length=20),
    vehicle_type: str | None = Form(..., min_length=2, max_length=40),
    photo: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    email = email.strip().lower()
    phone = phone.strip()
    if password != confirm_password:
        raise HTTPException(status_code=422, detail="Password and confirmation do not match.")
    if not phone.isdigit() or len(phone) != 10:
        raise HTTPException(status_code=422, detail="Enter a valid 10-digit phone number.")
    aadhaar_number = aadhaar_number.strip().replace(" ", "")
    if not aadhaar_number.isdigit() or len(aadhaar_number) != 12:
        raise HTTPException(status_code=422, detail="Enter a valid 12-digit Aadhaar number.")
    if not driving_license_number.strip():
        raise HTTPException(status_code=422, detail="Driving licence number is required.")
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
        aadhaar_number=aadhaar_number,
        driving_license_number=driving_license_number.strip().upper(),
        driving_license_expiry=driving_license_expiry.strip(),
        vehicle_number=vehicle_number.strip().upper(),
        vehicle_type=vehicle_type.strip(),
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
    partner.availability_status = "Online"
    db.commit()
    token = create_access_token({
        "sub": f"delivery:{partner.id}",
        "delivery_partner_id": partner.id,
        "token_type": "delivery",
    })
    return {"access_token": token, "token_type": "bearer", "name": partner.name, "delivery_number": partner.delivery_number, "availability_status": partner.availability_status}


def serialize_delivery(delivery: Delivery, order_number: str | None = None):
    return {
        **DeliveryResponse.model_validate(delivery).model_dump(),
        "order_number": order_number,
        "assigned_partner_id": delivery.assigned_partner_id,
        "assignment_status": delivery.assignment_status,
        "delivery_number": (
            delivery.delivery_agent.delivery_number
            if getattr(delivery, "delivery_agent", None) else None
        ),
        "partner_availability": (
            (delivery.delivery_agent or delivery.assigned_partner).availability_status
            if (getattr(delivery, "delivery_agent", None) or getattr(delivery, "assigned_partner", None)) else None
        ),
        "assigned_partner_name": (
            delivery.assigned_partner.name
            if getattr(delivery, "assigned_partner", None) else None
        ),
        "assigned_delivery_number": (
            delivery.assigned_partner.delivery_number
            if getattr(delivery, "assigned_partner", None) else None
        ),
    }


@router.get("/partners/available")
def get_available_delivery_partners(
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    partners = db.query(DeliveryPartner).filter(
        DeliveryPartner.status == "Approved",
        DeliveryPartner.availability_status.in_(["Online", "Available"]),
    ).order_by(DeliveryPartner.delivery_number.asc(), DeliveryPartner.id.asc()).all()
    max_number = db.query(func.max(DeliveryPartner.delivery_number)).scalar() or 0
    changed = False
    for partner in partners:
        if partner.delivery_number is None:
            max_number += 1
            partner.delivery_number = max_number
            changed = True
    if changed:
        db.commit()
        for partner in partners:
            db.refresh(partner)
    return [serialize_delivery_partner(partner) for partner in partners]


class AssignDeliveryPartnerRequest(BaseModel):
    delivery_partner_id: int


@router.post("/{delivery_id}/assign")
def assign_delivery_partner(
    delivery_id: int,
    payload: AssignDeliveryPartnerRequest,
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    delivery = db.query(Delivery).filter(Delivery.id == delivery_id).with_for_update().first()
    if delivery is None:
        raise HTTPException(404, "Delivery not found.")
    partner = db.query(DeliveryPartner).filter(
        DeliveryPartner.id == payload.delivery_partner_id,
        DeliveryPartner.status == "Approved",
    ).first()
    if partner is None:
        raise HTTPException(404, "Approved delivery partner not found.")
    if partner.availability_status not in {"Online", "Available"}:
        raise HTTPException(409, "This delivery partner is not available.")
    if delivery.status != PACKED:
        raise HTTPException(409, "A delivery partner can be assigned when the order is Packed and ready to ship.")
    if delivery.assignment_status == "Accepted":
        raise HTTPException(409, "This delivery has already been accepted.")
    delivery.assigned_partner_id = partner.id
    delivery.assignment_status = "Pending"
    db.add(DeliveryNotification(
        delivery_partner_id=partner.id,
        delivery_id=delivery.id,
        title="New delivery request",
        message=f"Please accept or reject order {delivery.tracking_id}.",
    ))
    db.commit()
    db.refresh(delivery)
    return serialize_delivery(delivery, None)


@router.get("/partners")
def get_delivery_partners(
    status_filter: str = Query("all", alias="status"),
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    query = db.query(DeliveryPartner)
    if status_filter.lower() != "all":
        query = query.filter(DeliveryPartner.availability_status == status_filter)
    partners = query.order_by(DeliveryPartner.delivery_number.asc(), DeliveryPartner.id.asc()).all()
    max_number = db.query(func.max(DeliveryPartner.delivery_number)).scalar() or 0
    changed = False
    for partner in partners:
        if partner.status == "Approved" and partner.delivery_number is None:
            max_number += 1
            partner.delivery_number = max_number
            changed = True
    if changed:
        db.commit()
        for partner in partners:
            db.refresh(partner)
    return [serialize_delivery_partner(p) for p in partners]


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
        "order_placed": counts.get(ORDER_PLACED, 0),
        "order_confirmed": counts.get(ORDER_CONFIRMED, 0),
        "packed": counts.get(PACKED, 0),
        "shipped": counts.get(SHIPPED, 0),
        "out_for_delivery": counts.get(OUT_FOR_DELIVERY, 0),
        "delivery_failed": counts.get(DELIVERY_FAILED, 0),
        "delivered": counts.get(DELIVERED, 0),
        "cancelled": counts.get(CANCELLED, 0),
        "returned": counts.get("Returned", 0),
        "by_status": [
            {"label": delivery_status, "value": count}
            for delivery_status, count in counts.items()
        ],
    }


@router.get("/statuses")
def get_delivery_statuses(
    current_admin: User = Depends(get_current_admin),
):
    return FULFILMENT_STATUSES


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
    except FulfilmentError as error:
        raise HTTPException(error.status_code, error.detail)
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


# -------------------------------------------------------------------
# Delivery partner portal: queue, status updates and notifications.
# Only the assigned partner who accepted the request can advance delivery.
# -------------------------------------------------------------------

class PartnerStatusUpdate(BaseModel):
    status: str = Field(min_length=1, max_length=50)


def serialize_partner_delivery(delivery: Delivery, order_number: str | None):
    return {
        "id": delivery.id,
        "order_id": delivery.order_id,
        "order_number": order_number,
        "tracking_id": delivery.tracking_id,
        "assignment_status": delivery.assignment_status,
        "customer_name": delivery.customer_name,
        "customer_phone": delivery.customer_phone,
        "delivery_address": delivery.delivery_address,
        "status": delivery.status,
        "next_statuses": sorted(PARTNER_TRANSITIONS.get(delivery.status, set())),
        "estimated_delivery": delivery.estimated_delivery,
        "updated_at": delivery.updated_at,
    }


@portal_router.get("/queue")
def partner_delivery_queue(
    partner: DeliveryPartner = Depends(get_current_delivery_partner),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Delivery, Order.order_id)
        .outerjoin(Order, Order.id == Delivery.order_id)
        .filter(
            Delivery.status.in_(PARTNER_QUEUE_STATUSES),
            Delivery.assigned_partner_id == partner.id,
            Delivery.assignment_status.in_(["Pending", "Accepted"]),
        )
        .order_by(Delivery.created_at.asc(), Delivery.id.asc())
        .all()
    )
    return [serialize_partner_delivery(delivery, number) for delivery, number in rows]


class DeliveryDecision(BaseModel):
    decision: str = Field(pattern="^(accept|reject)$")


@portal_router.post("/deliveries/{delivery_id}/decision")
def partner_decide_delivery(
    delivery_id: int,
    payload: DeliveryDecision,
    partner: DeliveryPartner = Depends(get_current_delivery_partner),
    db: Session = Depends(get_db),
):
    delivery = db.query(Delivery).filter(
        Delivery.id == delivery_id,
        Delivery.assigned_partner_id == partner.id,
    ).with_for_update().first()
    if delivery is None:
        raise HTTPException(404, "This delivery request is not assigned to you.")
    if delivery.assignment_status != "Pending":
        raise HTTPException(409, "This request has already been processed.")
    if payload.decision == "accept":
        delivery.assignment_status = "Accepted"
        delivery.delivery_agent_id = partner.id
        delivery.delivery_person = partner.name
        delivery.delivery_phone = partner.phone
        partner.availability_status = "Busy"
        message = "Delivery accepted."
    else:
        delivery.assignment_status = "Rejected"
        delivery.assigned_partner_id = None
        partner.availability_status = "Online"
        message = "Delivery request rejected."
    db.commit()
    return {"message": message, "assignment_status": delivery.assignment_status}


class PartnerAvailabilityUpdate(BaseModel):
    availability_status: str = Field(pattern="^(Online|Offline|Busy|Working)$")


@portal_router.patch("/availability")
def update_partner_availability(
    payload: PartnerAvailabilityUpdate,
    partner: DeliveryPartner = Depends(get_current_delivery_partner),
    db: Session = Depends(get_db),
):
    if partner.availability_status == "Busy" and payload.availability_status == "Offline":
        active = db.query(Delivery.id).filter(
            Delivery.delivery_agent_id == partner.id,
            Delivery.status.in_(PARTNER_QUEUE_STATUSES),
        ).first()
        if active:
            raise HTTPException(409, "Complete your active delivery before going offline.")
    partner.availability_status = payload.availability_status
    db.commit()
    return {"availability_status": partner.availability_status}


@portal_router.patch("/deliveries/{delivery_id}/status")
def partner_update_delivery_status(
    delivery_id: int,
    payload: PartnerStatusUpdate,
    partner: DeliveryPartner = Depends(get_current_delivery_partner),
    db: Session = Depends(get_db),
):
    delivery = (
        db.query(Delivery)
        .filter(Delivery.id == delivery_id)
        .with_for_update()
        .first()
    )
    if delivery is None:
        raise HTTPException(404, "Delivery not found")
    order = db.query(Order).filter(Order.id == delivery.order_id).first()
    if order is None:
        raise HTTPException(404, "Order for this delivery no longer exists.")

    try:
        change_status(
            db,
            order,
            delivery,
            payload.status,
            actor="partner",
            partner=partner,
        )
        if payload.status in {"Shipped", "Out for Delivery"}:
            partner.availability_status = "Working"
        db.commit()
    except FulfilmentError as error:
        db.rollback()
        raise HTTPException(error.status_code, error.detail)

    if payload.status in {"Delivered", "Delivery Failed"}:
        partner.availability_status = "Online"
        db.commit()
    db.refresh(delivery)
    return serialize_partner_delivery(delivery, order.order_id)


@portal_router.get("/notifications")
def partner_notifications(
    partner: DeliveryPartner = Depends(get_current_delivery_partner),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(DeliveryNotification)
        .filter(DeliveryNotification.delivery_partner_id == partner.id)
        .order_by(DeliveryNotification.created_at.desc(), DeliveryNotification.id.desc())
        .limit(100)
        .all()
    )
    return [
        {
            "id": row.id,
            "delivery_id": row.delivery_id,
            "title": row.title,
            "message": row.message,
            "is_read": row.is_read,
            "created_at": row.created_at,
        }
        for row in rows
    ]


@portal_router.patch("/notifications/{notification_id}/read")
def partner_mark_notification_read(
    notification_id: int,
    partner: DeliveryPartner = Depends(get_current_delivery_partner),
    db: Session = Depends(get_db),
):
    row = (
        db.query(DeliveryNotification)
        .filter(
            DeliveryNotification.id == notification_id,
            DeliveryNotification.delivery_partner_id == partner.id,
        )
        .first()
    )
    if row is None:
        raise HTTPException(404, "Notification not found")
    row.is_read = True
    db.commit()
    return {"id": row.id, "is_read": True}

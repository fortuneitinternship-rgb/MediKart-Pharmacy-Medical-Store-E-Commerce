import logging
from datetime import datetime
from urllib.parse import quote

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin, get_current_user
from app.database.database import get_db
from app.models.order import Order
from app.models.notification import Notification
from app.models.product import Product
from app.models.submission import (
    HealthRecord,
    OrderFeedback,
    Prescription,
)
from app.models.user import User
from app.services.prescription_ocr import (
    PrescriptionOcrFailed,
    PrescriptionOcrUnavailable,
    extract_prescription_text,
)
from app.schemas.submission import (
    HealthRecordCreate,
    HealthRecordResponse,
    OrderFeedbackCreate,
    PrescriptionResponse,
)

router = APIRouter(tags=["Submissions"])
logger = logging.getLogger(__name__)
MAX_PRESCRIPTION_SIZE = 10 * 1024 * 1024
MAX_PRESCRIPTION_VIDEO_SIZE = 15 * 1024 * 1024
PRESCRIPTION_VIDEO_TYPES = {"video/mp4", "video/webm"}
PRESCRIPTION_TYPES = {
    "application/pdf",
    "image/jpeg",
    "image/png",
}


class PrescriptionRecommendationCreate(BaseModel):
    product_ids: list[int] = Field(min_length=1, max_length=20)
    pharmacist_verified: bool
    message: str = Field(default="", max_length=1500)


@router.post(
    "/api/feedback",
    status_code=status.HTTP_201_CREATED,
)
def create_order_feedback(
    data: OrderFeedbackCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(
        Order.order_id == data.order_id,
        Order.user_id == current_user.id,
    ).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    feedback = OrderFeedback(
        user_id=current_user.id,
        order_id=order.order_id,
        rating=data.rating,
        feedback=data.feedback.strip(),
    )
    db.add(feedback)
    db.commit()
    db.refresh(feedback)
    return {"id": feedback.id, "message": "Feedback submitted"}


@router.get(
    "/api/health-records",
    response_model=list[HealthRecordResponse],
)
def get_health_records(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return db.query(HealthRecord).filter(
        HealthRecord.user_id == current_user.id
    ).order_by(HealthRecord.record_date.desc()).all()


@router.post(
    "/api/health-records",
    response_model=HealthRecordResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_health_record(
    data: HealthRecordCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = HealthRecord(user_id=current_user.id, **data.model_dump())
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.delete("/api/health-records/{record_id}")
def delete_health_record(
    record_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = db.query(HealthRecord).filter(
        HealthRecord.id == record_id,
        HealthRecord.user_id == current_user.id,
    ).first()
    if not record:
        raise HTTPException(status_code=404, detail="Health record not found")
    db.delete(record)
    db.commit()
    return {"message": "Health record deleted"}


@router.post(
    "/api/prescriptions",
    response_model=PrescriptionResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_prescription(
    file: UploadFile = File(...),
    video_proof: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if file.content_type not in PRESCRIPTION_TYPES:
        raise HTTPException(status_code=415, detail="Upload a PDF, JPEG, or PNG prescription")
    if video_proof.content_type not in PRESCRIPTION_VIDEO_TYPES:
        raise HTTPException(status_code=415, detail="Upload video proof in MP4 or WebM format")

    video_content = await video_proof.read(MAX_PRESCRIPTION_VIDEO_SIZE + 1)
    if not video_content:
        raise HTTPException(status_code=400, detail="The video proof is empty")
    if len(video_content) > MAX_PRESCRIPTION_VIDEO_SIZE:
        raise HTTPException(status_code=413, detail="Video proof must be 15 MB or smaller")

    content = await file.read(MAX_PRESCRIPTION_SIZE + 1)
    if not content:
        raise HTTPException(status_code=400, detail="The uploaded file is empty")
    if len(content) > MAX_PRESCRIPTION_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Prescription file must be 10 MB or smaller",
        )

    try:
        ocr_text = extract_prescription_text(content, file.content_type)
        ocr_status = "completed" if ocr_text else "no_text"
    except PrescriptionOcrUnavailable:
        logger.exception("Local prescription OCR is unavailable.")
        ocr_text = None
        ocr_status = "unavailable"
    except PrescriptionOcrFailed:
        logger.exception("Could not read uploaded prescription with local OCR.")
        ocr_text = None
        ocr_status = "failed"

    prescription = Prescription(
        user_id=current_user.id,
        filename=(file.filename or "prescription").replace("\\", "/").split("/")[-1],
        content_type=file.content_type,
        content=content,
        video_proof_filename=(video_proof.filename or "video-proof").replace("\\", "/").split("/")[-1],
        video_proof_content_type=video_proof.content_type,
        video_proof_content=video_content,
        ocr_text=ocr_text,
        ocr_status=ocr_status,
    )
    db.add(prescription)
    db.commit()
    db.refresh(prescription)
    return prescription


@router.get(
    "/api/prescriptions",
    response_model=list[PrescriptionResponse],
)
def get_prescriptions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return db.query(Prescription).filter(
        Prescription.user_id == current_user.id
    ).order_by(Prescription.created_at.desc()).all()


@router.get(
    "/api/admin/prescriptions",
)
def get_admin_prescriptions(
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    records = (
        db.query(Prescription, User)
        .join(User, Prescription.user_id == User.id)
        .order_by(Prescription.created_at.desc(), Prescription.id.desc())
        .all()
    )
    return [
        {
            "id": prescription.id,
            "user_id": prescription.user_id,
            "customer_name": customer.name,
            "customer_email": customer.email,
            "filename": prescription.filename,
            "content_type": prescription.content_type,
            "ocr_text": prescription.ocr_text,
            "ocr_status": prescription.ocr_status,
            "has_video_proof": bool(prescription.video_proof_content),
            "video_proof_filename": prescription.video_proof_filename,
            "created_at": prescription.created_at,
            "reviewed_at": prescription.reviewed_at,
        }
        for prescription, customer in records
    ]


@router.get("/api/admin/prescriptions/{prescription_id}/file")
def get_admin_prescription_file(
    prescription_id: int,
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    prescription = db.get(Prescription, prescription_id)
    if prescription is None:
        raise HTTPException(status_code=404, detail="Prescription not found.")

    filename = prescription.filename.replace('"', "")
    return Response(
        content=prescription.content,
        media_type=prescription.content_type,
        headers={
            "Content-Disposition": f"inline; filename*=UTF-8''{quote(filename)}",
            "X-Content-Type-Options": "nosniff",
        },
    )




@router.get("/api/admin/prescriptions/{prescription_id}/video-proof")
def get_admin_prescription_video(
    prescription_id: int,
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    prescription = db.get(Prescription, prescription_id)
    if prescription is None or not prescription.video_proof_content:
        raise HTTPException(status_code=404, detail="Prescription video proof not found.")
    filename = (prescription.video_proof_filename or "video-proof").replace('"', "")
    return Response(
        content=prescription.video_proof_content,
        media_type=prescription.video_proof_content_type or "video/mp4",
        headers={
            "Content-Disposition": f'inline; filename="{filename}"',
            "X-Content-Type-Options": "nosniff",
        },
    )

@router.post("/api/admin/prescriptions/{prescription_id}/recommendations")
def send_prescription_recommendations(
    prescription_id: int,
    data: PrescriptionRecommendationCreate,
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    if not data.pharmacist_verified:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="An authorized pharmacist must verify the prescription and product matches.",
        )

    prescription = db.get(Prescription, prescription_id)
    if prescription is None:
        raise HTTPException(status_code=404, detail="Prescription not found.")

    selected_ids = set(data.product_ids)
    products = (
        db.query(Product)
        .filter(Product.id.in_(selected_ids), Product.is_active.is_(True))
        .order_by(Product.name.asc())
        .all()
    )
    if len(products) != len(selected_ids):
        raise HTTPException(
            status_code=404,
            detail="One or more selected products are unavailable.",
        )

    product_names = ", ".join(product.name for product in products)
    extra_message = data.message.strip()
    message = (
        f"An authorized pharmacist reviewed your prescription and recommends: "
        f"{product_names}. Please confirm these items with your healthcare "
        f"provider and add them to your order when ready."
    )
    if extra_message:
        message = f"{message}\n\n{extra_message}"

    db.add(
        Notification(
            user_id=prescription.user_id,
            title="Prescription reviewed",
            message=message,
            link="/shop",
        )
    )
    prescription.reviewed_at = datetime.utcnow()
    db.commit()
    return {
        "message": "Product recommendations sent to the customer.",
        "product_ids": sorted(selected_ids),
    }

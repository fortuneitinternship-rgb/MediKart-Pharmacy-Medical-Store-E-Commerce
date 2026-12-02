from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.database.database import get_db
from app.models.password_reset_request import PasswordResetRequest
from app.models.user import User
from app.schemas.auth import (
    ForgotPasswordRequest,
    ResetPasswordRequest,
)
from app.services.otp import verify_email_otp

router = APIRouter()


@router.post("/forgot-password", status_code=status.HTTP_202_ACCEPTED)
def forgot_password(
    data: ForgotPasswordRequest,
    db: Session = Depends(get_db),
):
    normalized_email = data.email.lower().strip()
    user = db.query(User).filter(User.email == normalized_email).first()
    if user and user.is_active:
        pending_request = (
            db.query(PasswordResetRequest)
            .filter(
                PasswordResetRequest.user_id == user.id,
                PasswordResetRequest.status == "pending",
            )
            .first()
        )
        if pending_request is None:
            db.add(PasswordResetRequest(user_id=user.id))
            db.commit()

    return {
        "message": (
            "If this email belongs to an active account, a password reset "
            "request has been sent to an administrator for approval. You will "
            "receive an OTP by email if the request is approved."
        )
    }


@router.post("/reset-password")
def reset_password(
    data: ResetPasswordRequest,
    db: Session = Depends(get_db),
):
    user = verify_email_otp(data.email, data.otp, db, consume=True)
    user.hashed_password = hash_password(data.new_password)
    db.commit()

    return {"message": "Password reset successfully"}

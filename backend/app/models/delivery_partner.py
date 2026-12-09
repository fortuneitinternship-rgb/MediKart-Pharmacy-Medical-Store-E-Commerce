from sqlalchemy import Column, DateTime, Integer, String
from sqlalchemy.sql import func

from app.database.database import Base


class DeliveryPartner(Base):
    __tablename__ = "delivery_partners"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    email = Column(String(255), unique=True, nullable=False, index=True)
    phone = Column(String(20), unique=True, nullable=False, index=True)
    address = Column(String(500), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    profile_photo = Column(String(2048), nullable=False)
    aadhaar_number = Column(String(12), nullable=True)
    driving_license_number = Column(String(30), nullable=True)
    driving_license_expiry = Column(String(20), nullable=True)
    vehicle_number = Column(String(20), nullable=True)
    vehicle_type = Column(String(40), nullable=True)
    status = Column(String(20), default="Pending", nullable=False, index=True)
    availability_status = Column(String(20), default="Offline", nullable=False, index=True)
    delivery_number = Column(Integer, unique=True, nullable=True, index=True)
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(
        DateTime,
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

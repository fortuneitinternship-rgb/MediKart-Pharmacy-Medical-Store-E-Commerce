
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text
from sqlalchemy.sql import func
from app.database.database import Base


class Delivery(Base):
    __tablename__ = "deliveries"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, nullable=False, index=True)
    customer_name = Column(String(150), nullable=True)
    customer_phone = Column(String(15), nullable=True)

    tracking_id = Column(String(100), unique=True, index=True)
    delivery_person = Column(String(150), nullable=True)
    delivery_phone = Column(String(15), nullable=True)

    delivery_address = Column(Text, nullable=True)
    status = Column(String(50), default="Pending", nullable=False)
    estimated_delivery = Column(DateTime, nullable=True)
    delivered_at = Column(DateTime, nullable=True)

    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(
        DateTime,
        server_default=func.now(),
        onupdate=func.now()
    )


from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Float
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from app.database.database import Base


class Delivery(Base):
    __tablename__ = "deliveries"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, nullable=False, index=True)
    customer_name = Column(String(150), nullable=True)
    customer_phone = Column(String(15), nullable=True)

    tracking_id = Column(String(100), unique=True, index=True)
    # Delivery partner who last acted on this delivery (set on partner updates).
    assigned_partner_id = Column(
        Integer,
        ForeignKey("delivery_partners.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    assignment_status = Column(String(20), default="Unassigned", nullable=False, index=True)
    delivery_agent_id = Column(
        Integer,
        ForeignKey("delivery_partners.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    delivery_person = Column(String(150), nullable=True)
    delivery_phone = Column(String(15), nullable=True)

    delivery_address = Column(Text, nullable=True)
    status = Column(String(50), default="Order Placed", nullable=False)
    estimated_delivery = Column(DateTime, nullable=True)
    delivered_at = Column(DateTime, nullable=True)

    # Finance values are calculated when the customer places the order.
    # payment_amount mirrors the delivery charge collected for the order.
    # trip_cost is an estimated operating cost based on the selected distance tier.
    payment_amount = Column(Float, nullable=False, default=0, server_default="0")
    trip_cost = Column(Float, nullable=False, default=0, server_default="0")

    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    delivery_agent = relationship("DeliveryPartner", foreign_keys=[delivery_agent_id], lazy="joined")
    assigned_partner = relationship("DeliveryPartner", foreign_keys=[assigned_partner_id], lazy="joined")
    updated_at = Column(
        DateTime,
        server_default=func.now(),
        onupdate=func.now()
    )

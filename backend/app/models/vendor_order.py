from datetime import datetime

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text

from app.database.database import Base


class VendorOrder(Base):
    """A restock request the admin places with a vendor for one product."""

    __tablename__ = "vendor_orders"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(
        Integer,
        ForeignKey("products.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    product_name = Column(String(255), nullable=False)
    vendor_name = Column(String(150), nullable=False)
    quantity = Column(Integer, nullable=False)
    note = Column(Text, nullable=True)
    status = Column(String(20), nullable=False, default="Requested", index=True)
    requested_by = Column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    received_at = Column(DateTime, nullable=True)

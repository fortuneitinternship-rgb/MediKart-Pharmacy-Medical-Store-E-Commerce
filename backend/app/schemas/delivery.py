
from pydantic import BaseModel, ConfigDict
from typing import Optional
from datetime import datetime


class DeliveryCreate(BaseModel):
    order_id: int
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    delivery_address: Optional[str] = None
    delivery_person: Optional[str] = None
    delivery_phone: Optional[str] = None
    estimated_delivery: Optional[datetime] = None
    notes: Optional[str] = None


class DeliveryUpdate(BaseModel):
    status: Optional[str] = None
    delivery_person: Optional[str] = None
    delivery_phone: Optional[str] = None
    estimated_delivery: Optional[datetime] = None
    notes: Optional[str] = None


class DeliveryResponse(BaseModel):
    id: int
    order_id: int
    order_number: Optional[str] = None
    customer_name: Optional[str]
    customer_phone: Optional[str]
    tracking_id: Optional[str]
    delivery_person: Optional[str]
    assigned_partner_id: Optional[int] = None
    delivery_number: Optional[int] = None
    partner_availability: Optional[str] = None
    assigned_partner_name: Optional[str] = None
    assigned_delivery_number: Optional[int] = None
    assignment_status: Optional[str] = None
    delivery_phone: Optional[str]
    delivery_address: Optional[str]
    status: str
    estimated_delivery: Optional[datetime]
    delivered_at: Optional[datetime]
    notes: Optional[str]
    payment_amount: float = 0
    trip_cost: float = 0
    created_at: Optional[datetime]

    model_config = ConfigDict(from_attributes=True)

from datetime import datetime, timezone
from types import SimpleNamespace

from app.api.routers.payments import set_payment_state
from app.models.payment import Payment
from app.schemas.order import OrderResponse


def test_order_response_exposes_created_at_for_order_tracking():
    created_at = datetime(2026, 11, 10, 10, 0, tzinfo=timezone.utc)

    order = OrderResponse(
        id=1,
        order_id="MKTEST001",
        customer_name="Test Customer",
        phone="9999999999",
        address="Test Road",
        city="Hyderabad",
        state="Telangana",
        pincode="500001",
        payment_method="COD",
        delivery_type="normal",
        delivery_distance="short",
        delivery_charge=0,
        product_amount=100,
        discount=0,
        platform_fee=0,
        total_amount=100,
        status="Order Confirmed",
        created_at=created_at,
        items=[],
    )

    response = order.model_dump(mode="json")

    assert response["created_at"] is not None
    assert response["created_at"].startswith("2026-11-10T10:00:00")


def test_order_response_exposes_payment_and_delivery_event_times():
    booked_at = datetime(2026, 11, 10, 10, 0, tzinfo=timezone.utc)
    paid_at = datetime(2026, 11, 10, 10, 5, tzinfo=timezone.utc)
    status_updated_at = datetime(2026, 11, 11, 12, 30, tzinfo=timezone.utc)

    order = OrderResponse(
        id=1,
        order_id="MKTEST001",
        customer_name="Test Customer",
        phone="9999999999",
        address="Test Road",
        city="Hyderabad",
        state="Telangana",
        pincode="500001",
        payment_method="UPI",
        payment_status="Paid",
        delivery_type="normal",
        delivery_distance="short",
        delivery_charge=0,
        product_amount=100,
        discount=0,
        platform_fee=0,
        total_amount=100,
        status="In Transit",
        created_at=booked_at,
        payment_created_at=booked_at,
        paid_at=paid_at,
        delivery_status_updated_at=status_updated_at,
        items=[],
    )

    response = order.model_dump(mode="json")

    assert response["created_at"].startswith("2026-11-10T10:00:00")
    assert response["paid_at"].startswith("2026-11-10T10:05:00")
    assert response["delivery_status_updated_at"].startswith(
        "2026-11-11T12:30:00"
    )


def test_payment_state_records_the_first_successful_payment_time():
    payment = Payment(status="Pending")
    order = SimpleNamespace(payment_status="Pending")

    set_payment_state(payment, "Paid", order)
    paid_at = payment.paid_at

    assert paid_at is not None
    assert paid_at.tzinfo == timezone.utc
    assert order.payment_status == "Paid"

    set_payment_state(payment, "Paid", order)

    assert payment.paid_at == paid_at

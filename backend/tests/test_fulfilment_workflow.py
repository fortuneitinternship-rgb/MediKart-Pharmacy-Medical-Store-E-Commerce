"""
End-to-end checks for the order fulfilment workflow:

user places order -> admin confirms/packs -> delivery partner ships/out/failed
-> admin delivers, with customer and delivery notifications written to the DB.
"""

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token, hash_password
from app.database.database import Base, SessionLocal, engine
from app.database.migrations import upgrade_fulfilment_statuses
from app.main import app
from app.models.delivery import Delivery
from app.models.delivery_notification import DeliveryNotification
from app.models.delivery_partner import DeliveryPartner
from app.models.notification import Notification
from app.models.order import Order
from app.models.product import Product
from app.models.user import User
from app.models.vendor_order import VendorOrder
from app.scripts.seed_product_catalog import seed_catalog


SHIPPING = {
    "name": "Test Customer",
    "phone": "4155550100",
    "address": "123 Test Street",
    "city": "Oakland",
    "state": "CA",
    "pincode": "094601",
}

PARTNER_PASSWORD = "partner-pass-123"


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client
    engine.dispose()


@pytest.fixture
def world():
    """Fresh database with a customer, an admin, two approved partners and a product."""
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        customer = User(
            name="Shopper",
            email="shopper@example.com",
            hashed_password="unused",
        )
        admin = User(
            name="Owner",
            email="owner@example.com",
            hashed_password="unused",
            is_admin=True,
        )
        db.add_all([customer, admin])
        db.flush()
        for name, email, phone in [
            ("Ravi Rider", "ravi@example.com", "9000000001"),
            ("Sita Rider", "sita@example.com", "9000000002"),
        ]:
            db.add(
                DeliveryPartner(
                    name=name,
                    email=email,
                    phone=phone,
                    address="Hyderabad",
                    hashed_password=hash_password(PARTNER_PASSWORD),
                    profile_photo="/uploads/delivery/profiles/x.png",
                    status="Approved",
                )
            )
        db.commit()
        seed_catalog(
            db,
            [
                {
                    "id": 7001,
                    "name": "Cough Syrup",
                    "category": "Medicines",
                    "price": 120,
                    "discount_price": None,
                    "stock": 10,
                    "image": "/catalog/medicines/7001.png",
                    "rating": 4,
                    "reviews": 1,
                }
            ],
        )
        customer_id = customer.id
        admin_id = admin.id

    return {
        "customer_token": create_access_token({"sub": str(customer_id)}),
        "admin_token": create_access_token({"sub": str(admin_id)}),
        "admin_id": admin_id,
        "customer_id": customer_id,
    }


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def partner_token(client, email):
    response = client.post(
        "/api/delivery/login",
        json={"email": email, "password": PARTNER_PASSWORD},
    )
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


def place_order(client, token, quantity=2):
    response = client.post(
        "/api/checkout/orders",
        headers=auth(token),
        json={
            "items": [{"product_id": 7001, "quantity": quantity}],
            "shipping_address": SHIPPING,
            "payment_method": "COD",
            "delivery_type": "normal",
            "delivery_distance": "short",
        },
    )
    assert response.status_code == 201, response.text
    return response.json()["order"]


def set_status(client, token, order_number, status):
    return client.patch(
        f"/api/admin/orders/{order_number}/status",
        headers=auth(token),
        json={"status": status},
    )


def admin_delivery_status(client, admin_token, order_number):
    rows = client.get("/api/admin/deliveries/", headers=auth(admin_token)).json()
    return next(row["status"] for row in rows if row["order_number"] == order_number)


# ---------------------------------------------------------------- customer side


def test_only_customers_can_place_orders(client, world):
    response = client.post(
        "/api/checkout/orders",
        headers=auth(world["admin_token"]),
        json={
            "items": [{"product_id": 7001, "quantity": 1}],
            "shipping_address": SHIPPING,
            "payment_method": "COD",
            "delivery_type": "normal",
            "delivery_distance": "short",
        },
    )
    assert response.status_code == 403
    assert "Only customers can place orders" in response.json()["detail"]


def test_customer_order_starts_as_order_placed_in_both_order_and_delivery(client, world):
    order = place_order(client, world["customer_token"])
    assert order["status"] == "Order Placed"
    assert admin_delivery_status(client, world["admin_token"], order["order_id"]) == "Order Placed"


def test_customer_can_cancel_before_packing_and_stock_is_restored(client, world):
    order = place_order(client, world["customer_token"], quantity=3)
    with SessionLocal() as db:
        assert db.query(Product).filter(Product.id == 7001).one().stock == 7

    cancelled = client.patch(
        f"/api/orders/{order['order_id']}/cancel",
        headers=auth(world["customer_token"]),
        json={"reason": "Changed my mind"},
    )
    assert cancelled.status_code == 200, cancelled.text
    assert cancelled.json()["status"] == "Cancelled"

    with SessionLocal() as db:
        assert db.query(Product).filter(Product.id == 7001).one().stock == 10
    assert admin_delivery_status(client, world["admin_token"], order["order_id"]) == "Cancelled"


def test_customer_cannot_cancel_after_packing(client, world):
    order = place_order(client, world["customer_token"])
    assert set_status(client, world["admin_token"], order["order_id"], "Order Confirmed").status_code == 200
    assert set_status(client, world["admin_token"], order["order_id"], "Packed").status_code == 200

    response = client.patch(
        f"/api/orders/{order['order_id']}/cancel",
        headers=auth(world["customer_token"]),
        json={"reason": "Too late"},
    )
    assert response.status_code == 409


# ---------------------------------------------------------------- admin side


def test_admin_cannot_skip_steps(client, world):
    order = place_order(client, world["customer_token"])
    skipped = set_status(client, world["admin_token"], order["order_id"], "Packed")
    assert skipped.status_code == 409
    assert "Cannot move a delivery from Order Placed to Packed" in skipped.json()["detail"]


def test_admin_cannot_mark_delivered_before_out_for_delivery(client, world):
    order = place_order(client, world["customer_token"])
    for step in ["Order Confirmed", "Packed"]:
        assert set_status(client, world["admin_token"], order["order_id"], step).status_code == 200
    response = set_status(client, world["admin_token"], order["order_id"], "Delivered")
    assert response.status_code == 409


def test_delivery_management_statuses_are_the_workflow_labels(client, world):
    response = client.get("/api/admin/deliveries/statuses", headers=auth(world["admin_token"]))
    assert response.status_code == 200
    assert response.json() == [
        "Order Placed",
        "Order Confirmed",
        "Packed",
        "Shipped",
        "Out for Delivery",
        "Delivery Failed",
        "Delivered",
        "Cancelled",
    ]


def test_admin_status_change_notifies_customer_and_every_delivery_partner(client, world):
    order = place_order(client, world["customer_token"])
    assert set_status(client, world["admin_token"], order["order_id"], "Order Confirmed").status_code == 200
    assert set_status(client, world["admin_token"], order["order_id"], "Packed").status_code == 200

    with SessionLocal() as db:
        customer_notes = (
            db.query(Notification)
            .filter(Notification.user_id == world["customer_id"])
            .all()
        )
        assert any("Packed" in note.title for note in customer_notes)
        partner_notes = db.query(DeliveryNotification).all()
        packed_for_partners = [n for n in partner_notes if "Packed" in n.title]
        assert len(packed_for_partners) == 2  # both approved partners


def test_admin_delivery_list_and_stats_use_new_labels(client, world):
    order = place_order(client, world["customer_token"])
    set_status(client, world["admin_token"], order["order_id"], "Order Confirmed")

    stats = client.get("/api/admin/deliveries/stats", headers=auth(world["admin_token"])).json()
    assert stats["order_confirmed"] == 1
    assert stats["order_placed"] == 0

    filtered = client.get(
        "/api/admin/deliveries/",
        params={"status": "Order Confirmed"},
        headers=auth(world["admin_token"]),
    ).json()
    assert [row["order_number"] for row in filtered] == [order["order_id"]]


def test_admin_delivery_patch_uses_the_same_rules(client, world):
    order = place_order(client, world["customer_token"])
    with SessionLocal() as db:
        delivery_id = db.query(Delivery).filter(Delivery.order_id == order["id"]).one().id

    bad = client.patch(
        f"/api/admin/deliveries/{delivery_id}",
        headers=auth(world["admin_token"]),
        json={"status": "Shipped"},
    )
    assert bad.status_code == 409

    good = client.patch(
        f"/api/admin/deliveries/{delivery_id}",
        headers=auth(world["admin_token"]),
        json={"status": "Order Confirmed"},
    )
    assert good.status_code == 200
    assert good.json()["status"] == "Order Confirmed"


# ---------------------------------------------------------------- delivery partner side


def test_partner_queue_shows_only_packed_or_later_deliveries(client, world):
    order = place_order(client, world["customer_token"])
    token = partner_token(client, "ravi@example.com")

    assert client.get("/api/delivery/queue", headers=auth(token)).json() == []

    set_status(client, world["admin_token"], order["order_id"], "Order Confirmed")
    assert client.get("/api/delivery/queue", headers=auth(token)).json() == []

    set_status(client, world["admin_token"], order["order_id"], "Packed")
    queue = client.get("/api/delivery/queue", headers=auth(token)).json()
    assert len(queue) == 1
    assert queue[0]["order_number"] == order["order_id"]
    assert queue[0]["next_statuses"] == ["Shipped"]


def test_partner_full_delivery_cycle_with_failure_and_retry(client, world):
    order = place_order(client, world["customer_token"])
    for step in ["Order Confirmed", "Packed"]:
        set_status(client, world["admin_token"], order["order_id"], step)

    ravi = partner_token(client, "ravi@example.com")
    with SessionLocal() as db:
        delivery_id = db.query(Delivery).filter(Delivery.order_id == order["id"]).one().id

    def partner_set(token, status_value):
        return client.patch(
            f"/api/delivery/deliveries/{delivery_id}/status",
            headers=auth(token),
            json={"status": status_value},
        )

    accepted = client.post(
        f"/api/delivery/deliveries/{delivery_id}/decision",
        headers=auth(ravi),
        json={"decision": "accept"},
    )
    assert accepted.status_code == 200, accepted.text

    shipped = partner_set(ravi, "Shipped")
    assert shipped.status_code == 200, shipped.text
    assert shipped.json()["status"] == "Shipped"

    out = partner_set(ravi, "Out for Delivery")
    assert out.status_code == 200
    failed = partner_set(ravi, "Delivery Failed")
    assert failed.status_code == 200
    retry = partner_set(ravi, "Out for Delivery")
    assert retry.status_code == 200

    # Delivery is confirmed by the admin, not by the partner.
    assert partner_set(ravi, "Delivered").status_code == 403
    done = set_status(client, world["admin_token"], order["order_id"], "Delivered")
    assert done.status_code == 200
    assert done.json()["status"] == "Delivered"

    with SessionLocal() as db:
        saved_order = db.query(Order).filter(Order.order_id == order["order_id"]).one()
        saved_delivery = db.query(Delivery).filter(Delivery.id == delivery_id).one()
        assert saved_order.status == "Delivered"
        assert saved_delivery.status == "Delivered"
        assert saved_delivery.delivery_person == "Ravi Rider"
        assert saved_delivery.delivery_agent_id is not None
        assert saved_delivery.delivered_at is not None


def test_only_assigned_partner_can_act_and_must_accept_first(client, world):
    order = place_order(client, world["customer_token"])
    for step in ["Order Confirmed", "Packed"]:
        set_status(client, world["admin_token"], order["order_id"], step)
    with SessionLocal() as db:
        delivery_id = db.query(Delivery).filter(Delivery.order_id == order["id"]).one().id

    ravi = partner_token(client, "ravi@example.com")
    sita = partner_token(client, "sita@example.com")

    # The assigned partner cannot ship before accepting the request.
    pending = client.patch(
        f"/api/delivery/deliveries/{delivery_id}/status",
        headers=auth(ravi),
        json={"status": "Shipped"},
    )
    assert pending.status_code == 409
    assert "accept" in pending.json()["detail"].lower()

    # A different approved partner cannot take over another partner's job.
    wrong_partner = client.patch(
        f"/api/delivery/deliveries/{delivery_id}/status",
        headers=auth(sita),
        json={"status": "Shipped"},
    )
    assert wrong_partner.status_code == 403

    accepted = client.post(
        f"/api/delivery/deliveries/{delivery_id}/decision",
        headers=auth(ravi),
        json={"decision": "accept"},
    )
    assert accepted.status_code == 200

    shipped = client.patch(
        f"/api/delivery/deliveries/{delivery_id}/status",
        headers=auth(ravi),
        json={"status": "Shipped"},
    )
    assert shipped.status_code == 200, shipped.text
    assert shipped.json()["status"] == "Shipped"

def test_partner_cannot_set_packed_or_confirmed(client, world):
    order = place_order(client, world["customer_token"])
    for step in ["Order Confirmed", "Packed"]:
        set_status(client, world["admin_token"], order["order_id"], step)
    with SessionLocal() as db:
        delivery_id = db.query(Delivery).filter(Delivery.order_id == order["id"]).one().id

    ravi = partner_token(client, "ravi@example.com")
    for forbidden in ["Packed", "Order Confirmed", "Order Placed"]:
        response = client.patch(
            f"/api/delivery/deliveries/{delivery_id}/status",
            headers=auth(ravi),
            json={"status": forbidden},
        )
        assert response.status_code in (403, 409), forbidden


def test_partner_status_change_notifies_the_customer(client, world):
    order = place_order(client, world["customer_token"])
    for step in ["Order Confirmed", "Packed"]:
        set_status(client, world["admin_token"], order["order_id"], step)
    with SessionLocal() as db:
        delivery_id = db.query(Delivery).filter(Delivery.order_id == order["id"]).one().id

    ravi = partner_token(client, "ravi@example.com")
    client.patch(
        f"/api/delivery/deliveries/{delivery_id}/status",
        headers=auth(ravi),
        json={"status": "Shipped"},
    )

    notes = client.get("/api/notifications", headers=auth(world["customer_token"])).json()
    assert any("Shipped" in note["title"] for note in notes)


def test_partner_notifications_list_and_mark_read(client, world):
    order = place_order(client, world["customer_token"])
    set_status(client, world["admin_token"], order["order_id"], "Order Confirmed")
    ravi = partner_token(client, "ravi@example.com")

    notes = client.get("/api/delivery/notifications", headers=auth(ravi)).json()
    assert len(notes) == 1
    assert "Order Confirmed" in notes[0]["title"]

    marked = client.patch(
        f"/api/delivery/notifications/{notes[0]['id']}/read",
        headers=auth(ravi),
    )
    assert marked.status_code == 200
    assert marked.json()["is_read"] is True


def test_partner_endpoints_reject_customer_and_admin_tokens(client, world):
    assert client.get("/api/delivery/queue", headers=auth(world["customer_token"])).status_code == 401
    assert client.get("/api/delivery/queue", headers=auth(world["admin_token"])).status_code == 401
    assert client.get("/api/delivery/queue").status_code == 401


def test_customer_and_admin_cannot_use_partner_tokens(client, world):
    ravi = partner_token(client, "ravi@example.com")
    assert client.get("/api/orders/", headers=auth(ravi)).status_code == 401
    assert client.get("/api/admin/deliveries/", headers=auth(ravi)).status_code == 401


def test_blocked_partner_loses_queue_access(client, world):
    ravi = partner_token(client, "ravi@example.com")
    with SessionLocal() as db:
        partner = db.query(DeliveryPartner).filter(DeliveryPartner.email == "ravi@example.com").one()
        partner.status = "Blocked"
        db.commit()
    assert client.get("/api/delivery/queue", headers=auth(ravi)).status_code in (401, 403)


# ---------------------------------------------------------------- vendor restock


def test_vendor_restock_flow_adds_received_stock(client, world):
    admin = auth(world["admin_token"])

    low = client.get("/api/admin/vendor/low-stock?threshold=10", headers=admin).json()
    assert [item["id"] for item in low] == [7001]

    created = client.post(
        "/api/admin/vendor/orders",
        headers=admin,
        json={"product_id": 7001, "quantity": 25, "vendor_name": "MedSupply Co", "note": "Urgent"},
    )
    assert created.status_code == 201, created.text
    vendor_order = created.json()
    assert vendor_order["status"] == "Requested"

    low_after_request = client.get("/api/admin/vendor/low-stock?threshold=10", headers=admin).json()
    assert low_after_request[0]["open_restock_quantity"] == 25

    received = client.patch(
        f"/api/admin/vendor/orders/{vendor_order['id']}/receive",
        headers=admin,
    )
    assert received.status_code == 200
    assert received.json()["status"] == "Received"

    with SessionLocal() as db:
        assert db.query(Product).filter(Product.id == 7001).one().stock == 35
        assert db.query(VendorOrder).one().received_at is not None

    again = client.patch(f"/api/admin/vendor/orders/{vendor_order['id']}/receive", headers=admin)
    assert again.status_code == 409


def test_vendor_order_can_be_cancelled_only_while_requested(client, world):
    admin = auth(world["admin_token"])
    created = client.post(
        "/api/admin/vendor/orders",
        headers=admin,
        json={"product_id": 7001, "quantity": 5, "vendor_name": "MedSupply Co"},
    ).json()
    cancelled = client.patch(f"/api/admin/vendor/orders/{created['id']}/cancel", headers=admin)
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "Cancelled"
    assert client.patch(f"/api/admin/vendor/orders/{created['id']}/receive", headers=admin).status_code == 409


def test_vendor_endpoints_are_admin_only(client, world):
    customer = auth(world["customer_token"])
    assert client.get("/api/admin/vendor/low-stock", headers=customer).status_code == 403
    assert client.get("/api/admin/vendor/orders", headers=customer).status_code == 403


# ---------------------------------------------------------------- database upgrade


def test_legacy_status_labels_are_migrated(world):
    with SessionLocal() as db:
        order = Order(
            order_id="MK-LEGACY-1",
            customer_name="Old Customer",
            phone="4155550100",
            address="1 Old Road",
            city="Oakland",
            state="CA",
            pincode="94601",
            payment_method="COD",
            delivery_type="normal",
            delivery_distance="short",
            status="Pending",
        )
        db.add(order)
        db.flush()
        db.add(
            Delivery(
                order_id=order.id,
                tracking_id="MKD-LEGACY-1",
                status="Processing",
            )
        )
        db.commit()

    upgrade_fulfilment_statuses(engine)
    upgrade_fulfilment_statuses(engine)  # idempotent

    with SessionLocal() as db:
        migrated_order = db.query(Order).filter(Order.order_id == "MK-LEGACY-1").one()
        migrated_delivery = db.query(Delivery).filter(Delivery.tracking_id == "MKD-LEGACY-1").one()
        assert migrated_order.status == "Order Placed"
        assert migrated_delivery.status == "Packed"

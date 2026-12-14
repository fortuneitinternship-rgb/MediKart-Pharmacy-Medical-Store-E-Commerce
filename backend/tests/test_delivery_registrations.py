from app.core.security import create_access_token
from app.database.database import SessionLocal
from app.models.user import User
from tests.test_users import auth, client, users


def create_admin_token():
    with SessionLocal() as db:
        admin = User(
            name="Delivery Admin",
            email="delivery-admin@example.com",
            hashed_password="unused",
            is_admin=True,
        )
        db.add(admin)
        db.commit()
        return create_access_token({"sub": str(admin.id)})


def test_registration_list_route_does_not_parse_registrations_as_delivery_id(
    client,
    users,
):
    token = create_admin_token()

    response = client.get(
        "/api/admin/deliveries/registrations",
        headers=auth(token),
    )

    assert response.status_code == 200
    assert response.json() == []


def test_delivery_registration_can_be_approved_and_used_to_log_in(
    client,
    users,
    monkeypatch,
    tmp_path,
):
    from app.core.config import settings

    monkeypatch.setattr(settings, "UPLOAD_DIR", tmp_path)
    admin_token = create_admin_token()
    registration = client.post(
        "/api/delivery/register",
        data={
            "name": "Sam Delivery",
            "email": "sam.delivery@example.com",
            "password": "delivery-pass-123",
            "confirm_password": "delivery-pass-123",
            "address": "221B New Delhi",
            "phone": "9876543210",
            "aadhaar_number": "123456789012",
            "driving_license_number": "DL123456789",
            "driving_license_expiry": "2030-12-31",
            "vehicle_number": "TS09AB1234",
            "vehicle_type": "Bike",
        },
        files={
            "photo": (
                "profile.png",
                b"\x89PNG\r\n\x1a\nprofile-image",
                "image/png",
            )
        },
    )
    assert registration.status_code == 201, registration.text

    listed = client.get(
        "/api/admin/deliveries/registrations",
        headers=auth(admin_token),
    )
    assert listed.status_code == 200
    applicant = listed.json()[0]
    assert applicant["email"] == "sam.delivery@example.com"
    assert applicant["status"] == "Pending"

    approved = client.post(
        f"/api/admin/deliveries/registrations/{applicant['id']}/approve",
        headers=auth(admin_token),
    )
    assert approved.status_code == 200
    assert approved.json()["status"] == "Approved"

    login = client.post(
        "/api/delivery/login",
        json={
            "email": "sam.delivery@example.com",
            "password": "delivery-pass-123",
        },
    )
    assert login.status_code == 200
    assert login.json()["name"] == "Sam Delivery"
    assert login.json()["access_token"]

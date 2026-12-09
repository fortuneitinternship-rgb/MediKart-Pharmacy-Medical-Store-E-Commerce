import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
    deliveryPortalApi,
    getDeliveryApiError,
} from "../services/deliveryPortalApi";
import "./DeliveryPortal.css";

const emptyForm = {
    name: "",
    email: "",
    password: "",
    confirm_password: "",
    address: "",
    phone: "",
    aadhaar_number: "",
    driving_license_number: "",
    driving_license_expiry: "",
    vehicle_number: "",
    vehicle_type: "",
};

export default function DeliveryRegistration() {
    const [form, setForm] = useState(emptyForm);
    const [photo, setPhoto] = useState(null);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [loading, setLoading] = useState(false);
    const photoPreview = useMemo(
        () => photo ? URL.createObjectURL(photo) : "",
        [photo],
    );

    useEffect(() => () => {
        if (photoPreview) URL.revokeObjectURL(photoPreview);
    }, [photoPreview]);

    const updateField = (event) => {
        setForm((current) => ({
            ...current,
            [event.target.name]: event.target.value,
        }));
    };

    const submitRegistration = async (event) => {
        event.preventDefault();
        setError("");
        setSuccess("");
        if (form.password !== form.confirm_password) {
            setError("Password and confirmation do not match.");
            return;
        }
        if (!photo) {
            setError("Choose a profile photo to continue.");
            return;
        }

        const request = new FormData();
        Object.entries(form).forEach(([key, value]) => request.append(key, value));
        request.append("photo", photo);
        setLoading(true);
        try {
            const result = await deliveryPortalApi.register(request);
            setSuccess(result.message);
            setForm(emptyForm);
            setPhoto(null);
        } catch (registrationError) {
            setError(getDeliveryApiError(
                registrationError,
                "Unable to submit your registration.",
            ));
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="delivery-auth-page delivery-registration-page">
            <form
                className="delivery-auth-card delivery-registration-card"
                onSubmit={submitRegistration}
            >
                <h1>Delivery partner registration</h1>
                <p>Submit your details. You can sign in after an admin approves your request.</p>
                <div className="delivery-registration-fields">
                    <label>
                        Full name
                        <input
                            name="name"
                            autoComplete="name"
                            required
                            minLength={2}
                            maxLength={150}
                            value={form.name}
                            onChange={updateField}
                        />
                    </label>
                    <label>
                        Email address
                        <input
                            name="email"
                            type="email"
                            autoComplete="email"
                            required
                            maxLength={255}
                            value={form.email}
                            onChange={updateField}
                        />
                    </label>
                    <label>
                        Password
                        <input
                            name="password"
                            type="password"
                            autoComplete="new-password"
                            required
                            minLength={8}
                            maxLength={72}
                            value={form.password}
                            onChange={updateField}
                        />
                    </label>
                    <label>
                        Confirm password
                        <input
                            name="confirm_password"
                            type="password"
                            autoComplete="new-password"
                            required
                            minLength={8}
                            maxLength={72}
                            value={form.confirm_password}
                            onChange={updateField}
                        />
                    </label>
                    <label className="delivery-registration-address">
                        Address
                        <textarea
                            name="address"
                            autoComplete="street-address"
                            required
                            minLength={5}
                            maxLength={500}
                            rows={3}
                            value={form.address}
                            onChange={updateField}
                        />
                    </label>
                    <label>
                        Phone number
                        <input
                            name="phone"
                            type="tel"
                            autoComplete="tel"
                            required
                            inputMode="numeric"
                            pattern="[0-9]{10}"
                            maxLength={10}
                            value={form.phone}
                            onChange={updateField}
                        />
                    </label>
                    <label>
                        Aadhaar card number
                        <input name="aadhaar_number" inputMode="numeric" pattern="[0-9]{12}" maxLength={12} required value={form.aadhaar_number} onChange={updateField} placeholder="12-digit Aadhaar number" />
                    </label>
                    <label>
                        Driving licence number
                        <input name="driving_license_number" required maxLength={30} value={form.driving_license_number} onChange={updateField} />
                    </label>
                    <label>
                        Driving licence expiry
                        <input name="driving_license_expiry" type="date" required value={form.driving_license_expiry} onChange={updateField} />
                    </label>
                    <label>
                        Vehicle number
                        <input name="vehicle_number" required maxLength={20} value={form.vehicle_number} onChange={updateField} />
                    </label>
                    <label>
                        Vehicle type
                        <select name="vehicle_type" required value={form.vehicle_type} onChange={updateField}>
                            <option value="">Select vehicle type</option>
                            <option value="Motorcycle">Motorcycle</option>
                            <option value="Scooter">Scooter</option>
                            <option value="Bicycle">Bicycle</option>
                            <option value="Car">Car</option>
                            <option value="Other">Other</option>
                        </select>
                    </label>
                    <label className="delivery-registration-photo-field">
                        Profile photo
                        <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            required
                            onChange={(event) => setPhoto(event.target.files?.[0] || null)}
                        />
                        {photoPreview && (
                            <img
                                className="delivery-registration-photo-preview"
                                src={photoPreview}
                                alt="Selected profile preview"
                            />
                        )}
                        <small>JPEG, PNG, or WebP; maximum 5 MB.</small>
                    </label>
                </div>
                {error && <p className="delivery-error" role="alert">{error}</p>}
                {success && <p className="delivery-registration-success" role="status">{success}</p>}
                <button type="submit" disabled={loading}>
                    {loading ? "Submitting..." : "Submit registration"}
                </button>
                <Link to="/delivery/login">Already approved? Sign in</Link>
            </form>
        </main>
    );
}

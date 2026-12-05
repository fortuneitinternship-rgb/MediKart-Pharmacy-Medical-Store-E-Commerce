import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    deliveryPortalApi,
    getDeliveryApiError,
} from "../services/deliveryPortalApi";
import "./DeliveryPortal.css";

export default function DeliveryPortal() {
    const navigate = useNavigate();
    const token = localStorage.getItem("delivery_access_token");
    const [deliveries, setDeliveries] = useState([]);
    const [codes, setCodes] = useState({});
    const [errors, setErrors] = useState({});
    const [loading, setLoading] = useState(true);

    const loadDeliveries = useCallback(async () => {
        if (!token) {
            navigate("/delivery/login", { replace: true });
            return;
        }
        try {
            setDeliveries(await deliveryPortalApi.getAssigned(token));
        } catch (error) {
            const message = getDeliveryApiError(error, "Unable to load assigned deliveries.");
            setErrors({ page: message });
            if (error.response?.status === 401) {
                localStorage.removeItem("delivery_access_token");
                localStorage.removeItem("delivery_agent_name");
                navigate("/delivery/login", { replace: true });
            }
        } finally {
            setLoading(false);
        }
    }, [navigate, token]);

    useEffect(() => {
        loadDeliveries();
    }, [loadDeliveries]);

    const logout = () => {
        localStorage.removeItem("delivery_access_token");
        localStorage.removeItem("delivery_agent_name");
        navigate("/delivery/login", { replace: true });
    };

    const verifyDelivery = async (delivery) => {
        setErrors((current) => ({ ...current, [delivery.id]: "" }));
        try {
            await deliveryPortalApi.verifyOTP(
                delivery.id,
                codes[delivery.id] || "",
                token,
            );
            setCodes((current) => ({ ...current, [delivery.id]: "" }));
            await loadDeliveries();
        } catch (error) {
            setErrors((current) => ({
                ...current,
                [delivery.id]: getDeliveryApiError(error, "Unable to verify the code."),
            }));
        }
    };

    return (
        <main className="delivery-portal-page">
            <header className="delivery-portal-header">
                <div>
                    <h1>Delivery dashboard</h1>
                    <p>Welcome, {localStorage.getItem("delivery_agent_name") || "Delivery partner"}</p>
                </div>
                <button type="button" onClick={logout}>Sign out</button>
            </header>

            {errors.page && <p className="delivery-error" role="alert">{errors.page}</p>}
            {loading ? (
                <p>Loading assigned deliveries...</p>
            ) : deliveries.length === 0 ? (
                <p className="delivery-empty">No deliveries are currently assigned to you.</p>
            ) : (
                <section className="delivery-order-list" aria-label="Assigned deliveries">
                    {deliveries.map((delivery) => (
                        <article className="delivery-order-card" key={delivery.id}>
                            <div className="delivery-order-heading">
                                <div>
                                    <h2>{delivery.order_number || `Order #${delivery.order_id}`}</h2>
                                    <p>{delivery.tracking_id}</p>
                                </div>
                                <span className={`delivery-badge ${delivery.status.toLowerCase().replaceAll(" ", "-")}`}>
                                    {delivery.status}
                                </span>
                            </div>
                            <dl>
                                <div><dt>Customer</dt><dd>{delivery.customer_name || "N/A"}</dd></div>
                                <div><dt>Phone</dt><dd>{delivery.customer_phone || "N/A"}</dd></div>
                                <div><dt>Address</dt><dd>{delivery.delivery_address || "N/A"}</dd></div>
                            </dl>

                            {delivery.status === "Delivered" ? (
                                <p className="delivery-success">Delivery confirmed.</p>
                            ) : delivery.status !== "Out for Delivery" ? (
                                <p className="delivery-pending">Waiting for the admin to dispatch this order.</p>
                            ) : (
                                <form
                                    className="delivery-verify-form"
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        verifyDelivery(delivery);
                                    }}
                                >
                                    <label htmlFor={`otp-${delivery.id}`}>
                                        Enter the customer's 6-digit email code
                                    </label>
                                    <div>
                                        <input
                                            id={`otp-${delivery.id}`}
                                            inputMode="numeric"
                                            pattern="[0-9]{6}"
                                            maxLength={6}
                                            autoComplete="one-time-code"
                                            required
                                            value={codes[delivery.id] || ""}
                                            onChange={(event) => setCodes({
                                                ...codes,
                                                [delivery.id]: event.target.value.replace(/\D/g, "").slice(0, 6),
                                            })}
                                        />
                                        <button type="submit">Verify &amp; mark delivered</button>
                                    </div>
                                    {errors[delivery.id] && (
                                        <p className="delivery-error" role="alert">{errors[delivery.id]}</p>
                                    )}
                                </form>
                            )}
                        </article>
                    ))}
                </section>
            )}
        </main>
    );
}

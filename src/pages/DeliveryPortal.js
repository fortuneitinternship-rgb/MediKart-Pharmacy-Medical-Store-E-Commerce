import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    deliveryPortalApi,
    getDeliveryApiError,
} from "../services/deliveryPortalApi";
import { maskPhone } from "../utils/maskContactDetails";
import { statusClassName } from "../admin/services/fulfilmentStatuses";
import "./DeliveryPortal.css";

const REFRESH_INTERVAL_MS = 30000;

export default function DeliveryPortal() {
    const navigate = useNavigate();
    const token = localStorage.getItem("delivery_access_token");
    const [deliveries, setDeliveries] = useState([]);
    const [notifications, setNotifications] = useState([]);
    const [errors, setErrors] = useState({});
    const [busyId, setBusyId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [availability, setAvailability] = useState("Online");

    const signOut = useCallback(async () => {
        try {
            if (token) await deliveryPortalApi.updateAvailability("Offline", token);
        } catch (error) {
            // Signing out must still work if the network is unavailable.
        }
        localStorage.removeItem("delivery_access_token");
        localStorage.removeItem("delivery_agent_name");
        navigate("/delivery/login", { replace: true });
    }, [navigate, token]);

    const loadAll = useCallback(async () => {
        if (!token) {
            navigate("/delivery/login", { replace: true });
            return;
        }
        try {
            const [queue, inbox] = await Promise.all([
                deliveryPortalApi.getQueue(token),
                deliveryPortalApi.getNotifications(token),
            ]);
            setDeliveries(queue);
            setNotifications(inbox);
            setErrors((current) => ({ ...current, page: "" }));
        } catch (error) {
            setErrors((current) => ({
                ...current,
                page: getDeliveryApiError(error, "Unable to load deliveries."),
            }));
            if (error.response?.status === 401) {
                signOut();
            }
        } finally {
            setLoading(false);
        }
    }, [navigate, signOut, token]);

    useEffect(() => {
        loadAll();
        const timer = window.setInterval(loadAll, REFRESH_INTERVAL_MS);
        return () => window.clearInterval(timer);
    }, [loadAll]);

    const setStatus = async (delivery, nextStatus) => {
        setBusyId(delivery.id);
        setErrors((current) => ({ ...current, [delivery.id]: "" }));
        try {
            await deliveryPortalApi.updateStatus(delivery.id, nextStatus, token);
            await loadAll();
        } catch (error) {
            setErrors((current) => ({
                ...current,
                [delivery.id]: getDeliveryApiError(error, "Unable to update this delivery."),
            }));
        } finally {
            setBusyId(null);
        }
    };

    const markRead = async (notification) => {
        try {
            await deliveryPortalApi.markNotificationRead(notification.id, token);
            await loadAll();
        } catch (error) {
            setErrors((current) => ({
                ...current,
                page: getDeliveryApiError(error, "Unable to update the notification."),
            }));
        }
    };

    const unreadCount = notifications.filter((item) => !item.is_read).length;

    return (
        <main className="delivery-portal-page">
            <header className="delivery-portal-header">
                <div>
                    <h1>Delivery dashboard</h1>
                    <p>Welcome, {localStorage.getItem("delivery_agent_name") || "Delivery partner"}</p>
                </div>
                <div className="delivery-portal-account-actions">
                    <label>
                        Availability
                        <select value={availability} onChange={async (event) => {
                            const next = event.target.value;
                            try {
                                await deliveryPortalApi.updateAvailability(next, token);
                                setAvailability(next);
                            } catch (error) {
                                setErrors((current) => ({
                                    ...current,
                                    page: getDeliveryApiError(error, "Unable to update availability."),
                                }));
                            }
                        }}>
                            <option value="Online">Online</option>
                            <option value="Offline">Offline</option>
                            <option value="Busy">Busy</option>
                            <option value="Working">Working</option>
                        </select>
                    </label>
                    <button type="button" onClick={signOut}>Sign out</button>
                </div>
            </header>

            {errors.page && <p className="delivery-error" role="alert">{errors.page}</p>}

            <section className="delivery-order-list" aria-label="Admin notifications">
                <h2>Messages from admin {unreadCount > 0 && `(${unreadCount} new)`}</h2>
                {notifications.length === 0 ? (
                    <p className="delivery-empty">No messages yet.</p>
                ) : (
                    notifications.slice(0, 10).map((item) => (
                        <article className="delivery-order-card" key={item.id}>
                            <strong>{item.title}</strong>
                            <p>{item.message}</p>
                            {!item.is_read && (
                                <button type="button" onClick={() => markRead(item)}>Mark as read</button>
                            )}
                        </article>
                    ))
                )}
            </section>

            <h2>Deliveries</h2>
            {loading ? (
                <p>Loading deliveries...</p>
            ) : deliveries.length === 0 ? (
                <p className="delivery-empty">No deliveries are waiting for pickup or delivery right now.</p>
            ) : (
                <section className="delivery-order-list" aria-label="Deliveries">
                    {deliveries.map((delivery) => (
                        <article className="delivery-order-card" key={delivery.id}>
                            <div className="delivery-order-heading">
                                <div>
                                    <h2>{delivery.order_number || `Order #${delivery.order_id}`}</h2>
                                    <p>{delivery.tracking_id}</p>
                                </div>
                                <span className={`delivery-badge ${statusClassName(delivery.status)}`}>
                                    {delivery.status}
                                </span>
                            </div>
                            <dl>
                                <div><dt>Customer</dt><dd>{delivery.customer_name || "N/A"}</dd></div>
                                <div><dt>Phone</dt><dd>{maskPhone(delivery.customer_phone)}</dd></div>
                                <div><dt>Address</dt><dd>{delivery.delivery_address || "N/A"}</dd></div>
                            </dl>

                            {delivery.assignment_status === "Pending" && (
                                <div className="delivery-action-row">
                                    <button
                                        type="button"
                                        disabled={busyId === delivery.id}
                                        onClick={async () => {
                                            setBusyId(delivery.id);
                                            try {
                                                await deliveryPortalApi.decideDelivery(delivery.id, "accept", token);
                                                await loadAll();
                                            } catch (error) {
                                                setErrors((current) => ({ ...current, [delivery.id]: getDeliveryApiError(error, "Unable to accept request.") }));
                                            } finally { setBusyId(null); }
                                        }}
                                    >Accept delivery</button>
                                    <button
                                        type="button"
                                        disabled={busyId === delivery.id}
                                        onClick={async () => {
                                            setBusyId(delivery.id);
                                            try {
                                                await deliveryPortalApi.decideDelivery(delivery.id, "reject", token);
                                                await loadAll();
                                            } catch (error) {
                                                setErrors((current) => ({ ...current, [delivery.id]: getDeliveryApiError(error, "Unable to reject request.") }));
                                            } finally { setBusyId(null); }
                                        }}
                                    >Reject</button>
                                </div>
                            )}

                            {delivery.assignment_status === "Accepted" && delivery.next_statuses.length === 0 ? (
                                <p className="delivery-pending">Waiting for the next update from the admin.</p>
                            ) : delivery.assignment_status === "Accepted" ? (
                                <div className="delivery-action-row">
                                    {delivery.next_statuses.map((nextStatus) => (
                                        <button
                                            key={nextStatus}
                                            type="button"
                                            disabled={busyId === delivery.id}
                                            onClick={() => setStatus(delivery, nextStatus)}
                                        >
                                            Mark {nextStatus}
                                        </button>
                                    ))}
                                </div>
                            ) : null}

                            {errors[delivery.id] && (
                                <p className="delivery-error" role="alert">{errors[delivery.id]}</p>
                            )}
                        </article>
                    ))}
                </section>
            )}
        </main>
    );
}

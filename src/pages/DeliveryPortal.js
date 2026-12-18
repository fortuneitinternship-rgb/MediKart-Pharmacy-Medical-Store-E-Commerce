import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    deliveryPortalApi,
    getDeliveryApiError,
} from "../services/deliveryPortalApi";
import { maskPhone } from "../utils/maskContactDetails";
import { statusClassName } from "../admin/services/fulfilmentStatuses";
import "./DeliveryPortal.css";

const REFRESH_INTERVAL_MS = 30000;
const DELIVERY_STAGES = [
    "Order Confirmed",
    "Packed",
    "Shipped",
    "Out for Delivery",
    "Delivered",
];

const getStageIndex = (status) => {
    if (status === "Delivery Failed") return 3;
    if (status === "Returned" || status === "Cancelled") return -1;
    return DELIVERY_STAGES.indexOf(status);
};

export default function DeliveryPortal() {
    const navigate = useNavigate();
    const token = localStorage.getItem("delivery_access_token");
    const agentName = localStorage.getItem("delivery_agent_name") || "Delivery partner";

    const [deliveries, setDeliveries] = useState([]);
    const [notifications, setNotifications] = useState([]);
    const [errors, setErrors] = useState({});
    const [busyId, setBusyId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [availability, setAvailability] = useState("Online");
    const [search, setSearch] = useState("");

    const signOut = useCallback(async () => {
        try {
            if (token) await deliveryPortalApi.updateAvailability("Offline", token);
        } catch (error) {
            // Keep sign-out available when the network is unavailable.
        }
        localStorage.removeItem("delivery_access_token");
        localStorage.removeItem("delivery_agent_name");
        navigate("/delivery/login", { replace: true });
    }, [navigate, token]);

    const loadAll = useCallback(async (manual = false) => {
        if (!token) {
            navigate("/delivery/login", { replace: true });
            return;
        }

        if (manual) setRefreshing(true);
        try {
            const [queue, inbox] = await Promise.all([
                deliveryPortalApi.getQueue(token),
                deliveryPortalApi.getNotifications(token),
            ]);
            setDeliveries(Array.isArray(queue) ? queue : []);
            setNotifications(Array.isArray(inbox) ? inbox : []);
            setErrors((current) => ({ ...current, page: "" }));
        } catch (error) {
            setErrors((current) => ({
                ...current,
                page: getDeliveryApiError(error, "Unable to load deliveries. Please try again."),
            }));
            if (error.response?.status === 401) signOut();
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [navigate, signOut, token]);

    useEffect(() => {
        loadAll();
        const timer = window.setInterval(() => loadAll(), REFRESH_INTERVAL_MS);
        return () => window.clearInterval(timer);
    }, [loadAll]);

    const runDeliveryAction = async (delivery, action) => {
        setBusyId(delivery.id);
        setErrors((current) => ({ ...current, [delivery.id]: "" }));
        try {
            await action();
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

    const setStatus = (delivery, nextStatus) =>
        runDeliveryAction(delivery, () =>
            deliveryPortalApi.updateStatus(delivery.id, nextStatus, token)
        );

    const decideDelivery = (delivery, decision) =>
        runDeliveryAction(delivery, () =>
            deliveryPortalApi.decideDelivery(delivery.id, decision, token)
        );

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
    const activeCount = deliveries.filter((item) =>
        !["Delivered", "Cancelled", "Returned"].includes(item.status)
    ).length;
    const completedCount = deliveries.filter((item) => item.status === "Delivered").length;
    const pendingCount = deliveries.filter((item) =>
        item.assignment_status === "Pending"
    ).length;

    const visibleDeliveries = useMemo(() => {
        const term = search.trim().toLowerCase();
        if (!term) return deliveries;
        return deliveries.filter((delivery) =>
            [
                delivery.order_number,
                delivery.order_id,
                delivery.tracking_id,
                delivery.customer_name,
                delivery.customer_phone,
                delivery.delivery_address,
                delivery.status,
            ].some((value) => String(value || "").toLowerCase().includes(term))
        );
    }, [deliveries, search]);

    const updateAvailability = async (next) => {
        const previous = availability;
        setAvailability(next);
        try {
            await deliveryPortalApi.updateAvailability(next, token);
        } catch (error) {
            setAvailability(previous);
            setErrors((current) => ({
                ...current,
                page: getDeliveryApiError(error, "Unable to update availability."),
            }));
        }
    };

    return (
        <main className="delivery-portal-page">
            <div className="delivery-portal-shell">
                <header className="delivery-portal-header">
                    <div className="delivery-brand-block">
                        <div className="delivery-brand-mark" aria-hidden="true">M</div>
                        <div>
                            <p className="delivery-eyebrow">MEDIKART · PARTNER PORTAL</p>
                            <h1>Delivery dashboard</h1>
                            <p className="delivery-welcome">Welcome, <strong>{agentName}</strong>. Here is your delivery activity.</p>
                        </div>
                    </div>

                    <div className="delivery-portal-account-actions">
                        <label className="delivery-availability-control">
                            <span>Availability</span>
                            <select
                                aria-label="Availability"
                                value={availability}
                                onChange={(event) => updateAvailability(event.target.value)}
                            >
                                <option value="Online">Online</option>
                                <option value="Offline">Offline</option>
                                <option value="Busy">Busy</option>
                                <option value="Working">Working</option>
                            </select>
                        </label>
                        <button className="delivery-signout-button" type="button" onClick={signOut}>
                            Sign out
                        </button>
                    </div>
                </header>

                {errors.page && <p className="delivery-error delivery-page-alert" role="alert">{errors.page}</p>}

                <section className="delivery-stat-grid" aria-label="Delivery summary">
                    <article className="delivery-stat-card">
                        <span className="delivery-stat-icon delivery-stat-blue" aria-hidden="true">↗</span>
                        <div><p>Active deliveries</p><strong>{activeCount}</strong></div>
                    </article>
                    <article className="delivery-stat-card">
                        <span className="delivery-stat-icon delivery-stat-amber" aria-hidden="true">◷</span>
                        <div><p>Awaiting response</p><strong>{pendingCount}</strong></div>
                    </article>
                    <article className="delivery-stat-card">
                        <span className="delivery-stat-icon delivery-stat-green" aria-hidden="true">✓</span>
                        <div><p>Delivered</p><strong>{completedCount}</strong></div>
                    </article>
                    <article className="delivery-stat-card">
                        <span className="delivery-stat-icon delivery-stat-violet" aria-hidden="true">✉</span>
                        <div><p>Unread messages</p><strong>{unreadCount}</strong></div>
                    </article>
                </section>

                <section className="delivery-section delivery-notifications-section" aria-label="Admin notifications">
                    <div className="delivery-section-heading">
                        <div>
                            <p className="delivery-eyebrow">UPDATES</p>
                            <h2>Messages from admin {unreadCount > 0 && `(${unreadCount} new)`}</h2>
                        </div>
                        {unreadCount > 0 && <span className="delivery-count-pill">{unreadCount} unread</span>}
                    </div>
                    {notifications.length === 0 ? (
                        <div className="delivery-inline-empty">No messages yet.</div>
                    ) : (
                        <div className="delivery-notification-list">
                            {notifications.slice(0, 10).map((item) => (
                                <article className={`delivery-notification ${item.is_read ? "is-read" : "is-unread"}`} key={item.id}>
                                    <span className="delivery-notification-dot" aria-hidden="true" />
                                    <div className="delivery-notification-copy">
                                        <strong>{item.title}</strong>
                                        <p>{item.message}</p>
                                    </div>
                                    {!item.is_read && (
                                        <button
                                            className="delivery-text-button"
                                            type="button"
                                            onClick={() => markRead(item)}
                                        >
                                            Mark as read
                                        </button>
                                    )}
                                </article>
                            ))}
                        </div>
                    )}
                </section>

                <section className="delivery-section" aria-label="Deliveries">
                    <div className="delivery-section-heading delivery-orders-heading">
                        <div>
                            <p className="delivery-eyebrow">YOUR WORK</p>
                            <h2>Assigned deliveries</h2>
                            <p className="delivery-section-subtitle">Review order details and keep each delivery status up to date.</p>
                        </div>
                        <button
                            className="delivery-refresh-button"
                            type="button"
                            onClick={() => loadAll(true)}
                            disabled={refreshing || loading}
                        >
                            <span aria-hidden="true">{refreshing ? "…" : "↻"}</span>
                            {refreshing ? "Refreshing" : "Refresh"}
                        </button>
                    </div>

                    <div className="delivery-search-wrap">
                        <span aria-hidden="true">⌕</span>
                        <input
                            type="search"
                            aria-label="Search deliveries"
                            placeholder="Search by order, tracking ID, customer or address..."
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                        />
                    </div>

                    {loading ? (
                        <div className="delivery-loading-state"><span className="delivery-spinner" />Loading deliveries...</div>
                    ) : visibleDeliveries.length === 0 ? (
                        <div className="delivery-empty-state">
                            <span className="delivery-empty-icon" aria-hidden="true">▤</span>
                            <h3>{search ? "No matching deliveries" : "No deliveries are waiting for pickup or delivery right now."}</h3>
                            <p>{search ? "Try another order number, tracking ID or customer name." : "New delivery requests will appear here when they are assigned to you."}</p>
                        </div>
                    ) : (
                        <div className="delivery-card-list">
                            {visibleDeliveries.map((delivery) => {
                                const nextStatuses = Array.isArray(delivery.next_statuses) ? delivery.next_statuses : [];
                                const stageIndex = getStageIndex(delivery.status);
                                const isTerminal = ["Delivered", "Cancelled", "Returned"].includes(delivery.status);

                                return (
                                    <article className="delivery-job-card" key={delivery.id}>
                                        <div className="delivery-job-topline">
                                            <div>
                                                <span className="delivery-order-label">ORDER</span>
                                                <h3>{delivery.order_number || `Order #${delivery.order_id}`}</h3>
                                                <p className="delivery-tracking">Tracking ID: <strong>{delivery.tracking_id || "Not available"}</strong></p>
                                            </div>
                                            <span className={`delivery-badge ${statusClassName(delivery.status)}`}>
                                                {delivery.status || "Pending"}
                                            </span>
                                        </div>

                                        {!isTerminal && (
                                            <div className="delivery-progress" aria-label={`Delivery progress: ${delivery.status}`}>
                                                {DELIVERY_STAGES.map((stage, index) => (
                                                    <div className={`delivery-progress-step ${stageIndex >= index ? "is-complete" : ""}`} key={stage}>
                                                        <span className="delivery-progress-node">{stageIndex > index ? "✓" : index + 1}</span>
                                                        <span>{["Confirmed", "Packed order", "Dispatched", "On the way", "Completed"][index]}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        <div className="delivery-job-details">
                                            <div className="delivery-detail-item">
                                                <span className="delivery-detail-label">CUSTOMER</span>
                                                <strong>{delivery.customer_name || "Not provided"}</strong>
                                            </div>
                                            <div className="delivery-detail-item">
                                                <span className="delivery-detail-label">CONTACT</span>
                                                <strong>{maskPhone(delivery.customer_phone) || "Not provided"}</strong>
                                            </div>
                                            <div className="delivery-detail-item delivery-address-item">
                                                <span className="delivery-detail-label">DELIVERY ADDRESS</span>
                                                <strong>{delivery.delivery_address || "Address not available"}</strong>
                                            </div>
                                        </div>

                                        {delivery.assignment_status === "Pending" && (
                                            <div className="delivery-job-actions">
                                                <p className="delivery-action-hint">A new delivery request is waiting for your response.</p>
                                                <div className="delivery-action-buttons">
                                                    <button
                                                        className="delivery-primary-action"
                                                        type="button"
                                                        disabled={busyId === delivery.id}
                                                        onClick={() => decideDelivery(delivery, "accept")}
                                                    >
                                                        {busyId === delivery.id ? "Please wait..." : "Accept delivery"}
                                                    </button>
                                                    <button
                                                        className="delivery-secondary-action"
                                                        type="button"
                                                        disabled={busyId === delivery.id}
                                                        onClick={() => decideDelivery(delivery, "reject")}
                                                    >
                                                        Reject
                                                    </button>
                                                </div>
                                            </div>
                                        )}

                                        {delivery.assignment_status === "Accepted" && nextStatuses.length === 0 && (
                                            <p className="delivery-pending">You have accepted this delivery. Waiting for the next update from the admin.</p>
                                        )}

                                        {delivery.assignment_status === "Accepted" && nextStatuses.length > 0 && (
                                            <div className="delivery-job-actions">
                                                <span className="delivery-action-hint">Next step</span>
                                                <div className="delivery-action-buttons">
                                                    {nextStatuses.map((nextStatus) => (
                                                        <button
                                                            className="delivery-primary-action"
                                                            key={nextStatus}
                                                            type="button"
                                                            disabled={busyId === delivery.id}
                                                            onClick={() => setStatus(delivery, nextStatus)}
                                                        >
                                                            {busyId === delivery.id ? "Updating..." : `Mark ${nextStatus}`}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {errors[delivery.id] && (
                                            <p className="delivery-error" role="alert">{errors[delivery.id]}</p>
                                        )}
                                    </article>
                                );
                            })}
                        </div>
                    )}
                    <p className="delivery-auto-refresh-note">Delivery information refreshes automatically every 30 seconds.</p>
                </section>
            </div>
        </main>
    );
}

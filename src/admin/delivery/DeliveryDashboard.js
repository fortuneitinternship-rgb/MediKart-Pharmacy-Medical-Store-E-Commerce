import React, { useCallback, useEffect, useState } from "react";
import { deliveryApi } from "../services/deliveryApi";
import { getApiErrorMessage } from "../../services/api";
import { maskPhone } from "../../utils/maskContactDetails";
import {
    ADMIN_NEXT_STATUSES,
    FULFILMENT_STATUSES,
    statusClassName,
} from "../services/fulfilmentStatuses";
import "./Delivery.css";

const REFRESH_INTERVAL_MS = 15000;

const statCards = [
    ["Total Deliveries", "total", "total"],
    ["Order Placed", "order_placed", "order-placed"],
    ["Order Confirmed", "order_confirmed", "order-confirmed"],
    ["Packed", "packed", "packed"],
    ["Shipped", "shipped", "shipped"],
    ["Out for Delivery", "out_for_delivery", "out-for-delivery"],
    ["Delivery Failed", "delivery_failed", "delivery-failed"],
    ["Delivered", "delivered", "delivered"],
    ["Cancelled", "cancelled", "cancelled"],
    ["Returned", "returned", "returned"],
];

export default function DeliveryDashboard() {
    const [stats, setStats] = useState({});
    const [deliveries, setDeliveries] = useState([]);
    const [availablePartners] = useState([]);
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const loadData = useCallback(async ({ silent = false } = {}) => {
        try {
            if (!silent) setLoading(true);
            setError("");
            const [statistics, records] = await Promise.all([
                deliveryApi.getStats(),
                deliveryApi.getAll(search, status),
            ]);
            setStats(statistics);
            setDeliveries(records);
        } catch (err) {
            setError(getApiErrorMessage(err, "Unable to load delivery records."));
        } finally {
            if (!silent) setLoading(false);
        }
    }, [search, status]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    // Keep the table live while partners update deliveries from their portal.
    useEffect(() => {
        const timer = window.setInterval(() => loadData({ silent: true }), REFRESH_INTERVAL_MS);
        return () => window.clearInterval(timer);
    }, [loadData]);

    const assignPartner = async (item, partnerId) => {
        if (!partnerId) return;
        try {
            setError("");
            await deliveryApi.assignPartner(item.id, partnerId);
            setNotice(`Delivery request sent for ${item.order_number || `#${item.order_id}`}. Waiting for partner acceptance.`);
            await loadData({ silent: true });
        } catch (err) {
            setError(getApiErrorMessage(err, "Unable to assign delivery partner."));
        }
    };

    const changeStatus = async (item, nextStatus) => {
        try {
            setError("");
            await deliveryApi.update(item.id, { status: nextStatus });
            setNotice(
                `${item.order_number || `#${item.order_id}`} is now ${nextStatus}. The customer and delivery partners have been notified.`,
            );
            await loadData({ silent: true });
        } catch (err) {
            setError(getApiErrorMessage(err, "Unable to update delivery status."));
        }
    };

    return (
        <div className="delivery-page">
            <div className="delivery-heading">
                <div>
                    <h1>Delivery Management</h1>
                    <p>Track every order from placement to delivery.</p>
                </div>

                <button onClick={() => loadData()} className="refresh-btn">
                    Refresh
                </button>
            </div>

            <div className="delivery-stats">
                {statCards.map(([label, key, cssKey]) => (
                    <div className="delivery-stat-card" key={cssKey}>
                        <span>{label}</span>
                        <h2>{stats[key] ?? 0}</h2>
                    </div>
                ))}
            </div>

            <div className="delivery-toolbar">
                <input
                    type="search"
                    placeholder="Search customer, order or tracking ID..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />

                <select value={status} onChange={(e) => setStatus(e.target.value)}>
                    <option value="">All Statuses</option>
                    {FULFILMENT_STATUSES.map((deliveryStatus) => (
                        <option key={deliveryStatus} value={deliveryStatus}>
                            {deliveryStatus}
                        </option>
                    ))}
                </select>
            </div>

            {error && <p className="delivery-error" role="alert">{error}</p>}
            {notice && <p className="delivery-notice" role="status">{notice}</p>}

            {loading ? (
                <p>Loading deliveries...</p>
            ) : (
                <div className="delivery-table-wrapper">
                    <table className="delivery-table">
                        <thead>
                            <tr>
                                <th>Order ID</th>
                                <th>Customer</th>
                                <th>Tracking ID</th>
                                <th>Delivery Partner</th>
                                <th>Phone</th>
                                <th>Status</th>
                                <th>Update Status</th>
                            </tr>
                        </thead>

                        <tbody>
                            {deliveries.map((item) => {
                                const nextStatuses = ADMIN_NEXT_STATUSES[item.status] || [];
                                return (
                                    <tr key={item.id}>
                                        <td>{item.order_number || `#${item.order_id}`}</td>
                                        <td>{item.customer_name || "N/A"}</td>
                                        <td>{item.tracking_id}</td>
                                        <td>
                                            {item.delivery_person ? (
                                                <div className="delivery-assigned-partner">
                                                    <strong>{item.delivery_person}</strong>
                                                    <small>
                                                        {item.delivery_number ? `Delivery #${item.delivery_number}` : "Assigned"}
                                                        {item.assignment_status ? ` · ${item.assignment_status}` : ""}
                                                        {item.partner_availability ? ` · ${item.partner_availability}` : ""}
                                                    </small>
                                                </div>
                                            ) : item.assignment_status === "Pending" ? (
                                                <div className="delivery-assigned-partner">
                                                    <strong>{item.assigned_partner_name || "Delivery partner assigned"}</strong>
                                                    <small>Delivery #{item.assigned_delivery_number || "—"} · Awaiting acceptance</small>
                                                </div>
                                            ) : item.status !== "Packed" ? (
                                                <span className="delivery-assignment-hint">Available after packing</span>
                                            ) : (
                                                <select
                                                    aria-label={`Assign delivery partner for ${item.order_number || item.order_id}`}
                                                    className="delivery-partner-select"
                                                    value=""
                                                    onChange={(e) => assignPartner(item, e.target.value)}
                                                    disabled={availablePartners.length === 0 || item.assignment_status === "Pending"}
                                                >
                                                    <option value="">
                                                        {item.assignment_status === "Pending" ? "Awaiting acceptance" : "Select delivery boy"}
                                                    </option>
                                                    {availablePartners.map((partner) => (
                                                        <option key={partner.id} value={partner.id}>
                                                            {`#${partner.delivery_number || partner.id} - ${partner.name}`}
                                                        </option>
                                                    ))}
                                                </select>
                                            )}
                                            {item.assignment_status === "Rejected" && <small className="delivery-rejected-label">Previous request rejected</small>}
                                        </td>
                                        <td>{maskPhone(item.delivery_phone || item.customer_phone)}</td>
                                        <td>
                                            <span className={`delivery-badge ${statusClassName(item.status)}`}>
                                                {item.status}
                                            </span>
                                        </td>
                                        <td>
                                            <select
                                                aria-label={`Update status for ${item.order_number || item.order_id}`}
                                                value={item.status}
                                                disabled={nextStatuses.length === 0}
                                                onChange={(e) => changeStatus(item, e.target.value)}
                                            >
                                                <option value={item.status}>{item.status}</option>
                                                {nextStatuses.map((next) => (
                                                    <option key={next} value={next}>{next}</option>
                                                ))}
                                            </select>
                                        </td>
                                    </tr>
                                );
                            })}

                            {deliveries.length === 0 && (
                                <tr>
                                    <td colSpan="7">No deliveries found.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

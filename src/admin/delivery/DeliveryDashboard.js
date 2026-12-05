
import React, { useCallback, useEffect, useState } from "react";
import { deliveryApi } from "../services/deliveryApi";
import { getApiErrorMessage } from "../../services/api";
import { maskPhone } from "../../utils/maskContactDetails";
import "./Delivery.css";

const nextStatuses = {
    Pending: ["Confirmed", "Failed", "Cancelled"],
    Confirmed: ["Packed", "Failed", "Cancelled"],
    Packed: ["Shipped", "Failed", "Cancelled"],
    Shipped: ["Failed", "Cancelled"],
    "Out for Delivery": ["Failed", "Cancelled"],
    Delivered: [],
    Failed: ["Returned", "Cancelled"],
    Returned: [],
    Cancelled: [],
};

export default function DeliveryDashboard() {
    const [stats, setStats] = useState({});
    const [deliveries, setDeliveries] = useState([]);
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [assignments, setAssignments] = useState({});
    const [agents, setAgents] = useState([]);
    const [notice, setNotice] = useState("");

    const loadData = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const [statistics, records, deliveryAgents] = await Promise.all([
                deliveryApi.getStats(),
                deliveryApi.getAll(search, status),
                deliveryApi.getAgents(),
            ]);

            setStats(statistics);
            setDeliveries(records);
            setAgents(deliveryAgents);
        } catch (err) {
            setError(getApiErrorMessage(err, "Unable to load delivery records."));
        } finally {
            setLoading(false);
        }
    }, [search, status]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const updateStatus = async (id, newStatus) => {
        try {
            await deliveryApi.update(id, { status: newStatus });
            await loadData();
        } catch (err) {
            setError(getApiErrorMessage(err, "Unable to update delivery status."));
        }
    };

    const updateAssignment = (item, value) => {
        setAssignments((current) => ({
            ...current,
            [item.id]: {
                delivery_agent_id: value,
            },
        }));
    };

    const saveAssignment = async (item) => {
        try {
            await deliveryApi.update(item.id, {
                delivery_agent_id: assignments[item.id]?.delivery_agent_id
                    ? Number(assignments[item.id].delivery_agent_id)
                    : null,
            });
            setAssignments((current) => {
                const next = { ...current };
                delete next[item.id];
                return next;
            });
            await loadData();
        } catch (err) {
            setError(getApiErrorMessage(err, "Unable to save delivery assignment."));
        }
    };

    const sendOTP = async (item) => {
        try {
            const result = await deliveryApi.sendOTP(item.id);
            setNotice(result.message);
            await loadData();
        } catch (err) {
            setError(getApiErrorMessage(err, "Unable to send delivery code."));
        }
    };

    const cards = [
        ["Total Deliveries", stats.total, "total"],
        ["Pending", stats.pending, "pending"],
        ["Packed", stats.packed, "packed"],
        ["Shipped", stats.shipped, "shipped"],
        ["Out for Delivery", stats.out_for_delivery, "out"],
        ["Delivered", stats.delivered, "delivered"],
        ["Failed", stats.failed, "failed"],
        ["Returned", stats.returned, "returned"],
        ["Cancelled", stats.cancelled, "cancelled"],
    ];

    return (
        <div className="delivery-page">
            <div className="delivery-heading">
                <div>
                    <h1>Delivery Management</h1>
                    <p>Manage and monitor all MEDIKART deliveries.</p>
                </div>

                <button onClick={loadData} className="refresh-btn">
                    Refresh
                </button>
            </div>

            <div className="delivery-stats">
                {cards.map(([label, value, key]) => (
                    <div className="delivery-stat-card" key={key}>
                        <span>{label}</span>
                        <h2>{value ?? 0}</h2>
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

                <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                >
                    <option value="">All Statuses</option>
                    {["Pending", "Confirmed", "Packed", "Shipped", "Out for Delivery", "Delivered", "Failed", "Returned", "Cancelled"].map((deliveryStatus) => (
                        <option key={deliveryStatus}>{deliveryStatus}</option>
                    ))}
                </select>
            </div>

            {error && <p className="delivery-error">{error}</p>}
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
                                <th>Assignment</th>
                            </tr>
                        </thead>

                        <tbody>
                            {deliveries.map((item) => (
                                <tr key={item.id}>
                                    <td>{item.order_number || `#${item.order_id}`}</td>
                                    <td>{item.customer_name || "N/A"}</td>
                                    <td>{item.tracking_id}</td>
                                    <td>
                                        <select
                                            aria-label={`Delivery partner for ${item.order_number || item.order_id}`}
                                            value={assignments[item.id]?.delivery_agent_id
                                                ?? item.delivery_agent_id
                                                ?? ""}
                                            onChange={(event) =>
                                                updateAssignment(item, event.target.value)
                                            }
                                        >
                                            <option value="">Unassigned</option>
                                            {agents.map((agent) => (
                                                <option key={agent.id} value={agent.id}>
                                                    {agent.name}
                                                </option>
                                            ))}
                                        </select>
                                    </td>
                                    <td>{maskPhone(item.delivery_phone)}</td>

                                    <td>
                                        <span className={`delivery-badge ${item.status.toLowerCase().replaceAll(" ", "-")
                                            }`}>
                                            {item.status}
                                        </span>
                                    </td>

                                    <td>
                                        <select
                                            value={item.status}
                                            onChange={(e) =>
                                                updateStatus(item.id, e.target.value)
                                            }
                                        >
                                            {[item.status, ...(nextStatuses[item.status] || [])].map((deliveryStatus) => (
                                                <option key={deliveryStatus}>{deliveryStatus}</option>
                                            ))}
                                        </select>
                                    </td>

                                    <td>
                                        <button
                                            className="save-assignment"
                                            onClick={() => saveAssignment(item)}
                                        >
                                            Save assignment
                                        </button>
                                        <button
                                            className="send-delivery-otp"
                                            disabled={
                                                !(assignments[item.id]?.delivery_agent_id
                                                    ?? item.delivery_agent_id)
                                                || !["Shipped", "Out for Delivery"].includes(item.status)
                                            }
                                            onClick={() => sendOTP(item)}
                                        >
                                            Send customer OTP
                                        </button>
                                    </td>
                                </tr>
                            ))}

                            {deliveries.length === 0 && (
                                <tr>
                                    <td colSpan="8">No deliveries found.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

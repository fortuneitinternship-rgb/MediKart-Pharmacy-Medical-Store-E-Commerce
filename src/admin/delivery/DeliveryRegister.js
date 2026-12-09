import React, { useCallback, useEffect, useMemo, useState } from "react";
import { deliveryApi } from "../services/deliveryApi";
import { getApiErrorMessage } from "../../services/api";
import { maskEmail, maskPhone } from "../../utils/maskContactDetails";
import "./DeliveryRegister.css";

const apiOrigin = (process.env.REACT_APP_API_URL || "http://127.0.0.1:8000")
    .replace(/\/api\/?$/i, "")
    .replace(/\/+$/, "");

const profileUrl = (image) => {
    if (!image) return "";
    if (/^(https?:|data:|blob:)/i.test(image)) return image;
    return `${apiOrigin}/${image.replace(/^\/+/, "")}`;
};

const registrationUrl = `${window.location.origin}/delivery/register`;

export default function DeliveryRegister() {
    const [registrations, setRegistrations] = useState([]);
    const [status, setStatus] = useState("Pending");
    const [search, setSearch] = useState("");
    const [selected, setSelected] = useState(null);
    const [showQr, setShowQr] = useState(false);
    const [showRegistrationForm, setShowRegistrationForm] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const qrUrl = useMemo(
        () => `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(registrationUrl)}`,
        [],
    );

    const loadRegistrations = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            setRegistrations(await deliveryApi.getRegistrations(status, search));
        } catch (loadError) {
            setError(getApiErrorMessage(
                loadError,
                "Unable to load delivery registration requests.",
            ));
        } finally {
            setLoading(false);
        }
    }, [search, status]);

    useEffect(() => {
        loadRegistrations();
    }, [loadRegistrations]);

    const review = async (agent, action) => {
        setError("");
        setNotice("");
        try {
            if (action === "approve") {
                await deliveryApi.approveRegistration(agent.id);
                setNotice(`${agent.name} is approved and can now sign in.`);
            } else if (action === "reject") {
                await deliveryApi.rejectRegistration(agent.id);
                setNotice(`Registration for ${agent.name} was rejected.`);
            } else if (action === "remove") {
                await deliveryApi.removeRegistration(agent.id);
                setNotice(`${agent.name}'s registration was removed.`);
            } else {
                await deliveryApi.blockAgent(agent.id);
                setNotice(`${agent.name}'s delivery account is blocked.`);
            }
            setSelected(null);
            await loadRegistrations();
        } catch (actionError) {
            setError(getApiErrorMessage(
                actionError,
                "Unable to update this delivery registration.",
            ));
        }
    };

    return (
        <section className="delivery-register">
            <header className="delivery-register-heading">
                <div>
                    <h2>Delivery Register</h2>
                    <p>Review delivery person applications and approve access.</p>
                </div>
                <button
                    type="button"
                    className="delivery-register-primary"
                    onClick={() => setShowQr(true)}
                >
                    Show registration QR code
                </button>
            </header>

            <div className="delivery-register-toolbar">
                <input
                    type="search"
                    aria-label="Search delivery registrations"
                    placeholder="Search by name or email..."
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                />
                <select
                    aria-label="Filter registrations by status"
                    value={status}
                    onChange={(event) => setStatus(event.target.value)}
                >
                    <option value="Pending">Pending</option>
                    <option value="Approved">Approved</option>
                    <option value="Rejected">Rejected</option>
                    <option value="Blocked">Blocked</option>
                    <option value="all">All registrations</option>
                </select>
                <button type="button" onClick={loadRegistrations}>Refresh</button>
            </div>

            {error && <p className="delivery-register-error" role="alert">{error}</p>}
            {notice && <p className="delivery-register-notice" role="status">{notice}</p>}

            {loading ? (
                <p>Loading registrations...</p>
            ) : (
                <div className="delivery-register-table-wrap">
                    <table className="delivery-register-table">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Photo</th>
                                <th>Name</th>
                                <th>Email</th>
                                <th>Phone</th>
                                <th>Delivery No.</th>
                                <th>Availability</th>
                                <th>Status</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {registrations.map((agent, index) => (
                                <tr key={agent.id}>
                                    <td>{index + 1}</td>
                                    <td><img className="delivery-register-row-photo" src={profileUrl(agent.profile_photo)} alt={`${agent.name} profile`} /></td>
                                    <td>{agent.name}</td>
                                    <td>{maskEmail(agent.email)}</td>
                                    <td>{maskPhone(agent.phone)}</td>
                                    <td>{agent.delivery_number ? `#${agent.delivery_number}` : "—"}</td>
                                    <td>{agent.status === "Approved" ? (agent.availability_status || "Offline") : "—"}</td>
                                    <td>
                                        <span className={`delivery-register-status ${agent.status.toLowerCase()}`}>
                                            {agent.status}
                                        </span>
                                    </td>
                                    <td className="delivery-register-actions">
                                        <button type="button" onClick={() => setSelected(agent)}>
                                            View
                                        </button>
                                        {agent.status === "Pending" && (
                                            <>
                                                <button
                                                    type="button"
                                                    className="approve"
                                                    onClick={() => review(agent, "approve")}
                                                >
                                                    Approve
                                                </button>
                                                <button
                                                    type="button"
                                                    className="reject"
                                                    onClick={() => review(agent, "reject")}
                                                >
                                                    Reject
                                                </button>
                                            </>
                                        )}

                                        {agent.status === "Approved" && (
                                            <button
                                                type="button"
                                                className="reject"
                                                onClick={() => review(agent, "block")}
                                            >
                                                Block
                                            </button>
                                        )}

                                        {agent.status === "Blocked" && (
                                            <button
                                                type="button"
                                                className="unblock"
                                                onClick={() => {
                                                    if (window.confirm(
                                                        `Are you sure you want to unblock ${agent.name}?`
                                                    )) {
                                                        review(agent, "unblock");
                                                    }
                                                }}
                                            >
                                                Unblock
                                            </button>
                                        )}

                                        <button type="button" className="remove" onClick={() => {
                                            if (window.confirm(`Remove ${agent.name}'s registration?`)) review(agent, "remove");
                                        }}>Remove</button>
                                    </td>
                                </tr>
                            ))}
                            {registrations.length === 0 && (
                                <tr>
                                    <td colSpan="9">No registration requests found.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {showQr && (
                <div
                    className="delivery-register-overlay"
                    role="presentation"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) setShowQr(false);
                    }}
                >
                    <section
                        className="delivery-register-modal qr-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="delivery-qr-title"
                    >
                        <button
                            type="button"
                            className="delivery-register-close"
                            aria-label="Close QR code"
                            onClick={() => setShowQr(false)}
                        >
                            ×
                        </button>
                        <h2 id="delivery-qr-title">Delivery person registration</h2>
                        <p>Scan this code to open the registration form.</p>
                        <a
                            className="delivery-register-qr-link"
                            href={registrationUrl}
                            aria-label="QR code link to delivery registration form"
                            onClick={(event) => {
                                event.preventDefault();
                                setShowRegistrationForm(true);
                            }}
                        >
                            <img src={qrUrl} alt="QR code for delivery person registration" />
                        </a>
                        <a
                            href={registrationUrl}
                            onClick={(event) => {
                                event.preventDefault();
                                setShowRegistrationForm(true);
                            }}
                        >
                            Open registration form
                        </a>
                    </section>
                </div>
            )}

            {showRegistrationForm && (
                <div className="delivery-register-overlay delivery-registration-overlay">
                    <section
                        className="delivery-register-modal delivery-registration-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="delivery-registration-popup-title"
                    >
                        <button
                            type="button"
                            className="delivery-register-close"
                            aria-label="Close registration form"
                            onClick={() => setShowRegistrationForm(false)}
                        >
                            ×
                        </button>
                        <h2 id="delivery-registration-popup-title">Delivery person registration</h2>
                        <iframe
                            title="Delivery person registration form"
                            src={registrationUrl}
                        />
                    </section>
                </div>
            )}

            {selected && (
                <div
                    className="delivery-register-overlay"
                    role="presentation"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) setSelected(null);
                    }}
                >
                    <section
                        className="delivery-register-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="delivery-review-title"
                    >
                        <button
                            type="button"
                            className="delivery-register-close"
                            aria-label="Close registration details"
                            onClick={() => setSelected(null)}
                        >
                            ×
                        </button>
                        <h2 id="delivery-review-title">Registration Request</h2>
                        {selected.profile_photo && (
                            <img
                                className="delivery-register-photo"
                                src={profileUrl(selected.profile_photo)}
                                alt={`${selected.name}'s profile`}
                            />
                        )}
                        <dl className="delivery-register-details">
                            <div><dt>Name</dt><dd>{selected.name}</dd></div>
                            <div><dt>Email</dt><dd>{maskEmail(selected.email)}</dd></div>
                            <div><dt>Phone</dt><dd>{maskPhone(selected.phone)}</dd></div>
                            <div><dt>Delivery number</dt><dd>{selected.delivery_number ? `#${selected.delivery_number}` : "Assigned after approval"}</dd></div>
                            <div><dt>Availability</dt><dd>{selected.availability_status || "Offline"}</dd></div>
                            <div><dt>Address</dt><dd>{selected.address}</dd></div>
                            <div><dt>Aadhaar number</dt><dd>{selected.aadhaar_number || "Not supplied"}</dd></div>
                            <div><dt>Driving licence</dt><dd>{selected.driving_license_number || "Not supplied"}</dd></div>
                            <div><dt>Licence expiry</dt><dd>{selected.driving_license_expiry || "Not supplied"}</dd></div>
                            <div><dt>Vehicle number</dt><dd>{selected.vehicle_number || "Not supplied"}</dd></div>
                            <div><dt>Vehicle type</dt><dd>{selected.vehicle_type || "Not supplied"}</dd></div>
                            <div><dt>Status</dt><dd>{selected.status}</dd></div>
                        </dl>
                        {selected.status === "Pending" && (
                            <div className="delivery-register-review-actions">
                                <button
                                    type="button"
                                    className="approve"
                                    onClick={() => review(selected, "approve")}
                                >
                                    Accept registration
                                </button>
                                <button
                                    type="button"
                                    className="reject"
                                    onClick={() => review(selected, "reject")}
                                >
                                    Reject
                                </button>
                            </div>
                        )}
                        {selected.status === "Approved" && (
                            <button type="button" className="reject" onClick={() => review(selected, "block")}>Block account</button>
                        )}
                        <button type="button" className="remove" onClick={() => {
                            if (window.confirm(`Remove ${selected.name}'s registration?`)) review(selected, "remove");
                        }}>Remove registration</button>
                    </section>
                </div>
            )}
        </section>
    );
}

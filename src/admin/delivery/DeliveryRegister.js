
import React, {
    useCallback,
    useEffect,
    useMemo,
    useState
} from "react";

import { deliveryApi } from "../services/deliveryApi";
import { getApiErrorMessage } from "../../services/api";
import {
    maskEmail,
    maskPhone
} from "../../utils/maskContactDetails";

import "./DeliveryRegister.css";

const apiOrigin = (
    process.env.REACT_APP_API_URL ||
    "http://127.0.0.1:8000"
)
    .replace(/\/api\/?$/i, "")
    .replace(/\/+$/, "");

const profileUrl = (image) => {
    if (!image) return "";

    if (/^(https?:|data:|blob:)/i.test(image)) {
        return image;
    }

    return `${apiOrigin}/${image.replace(/^\/+/, "")}`;
};

const registrationUrl =
    `${window.location.origin}/delivery/register`;

export default function DeliveryRegister() {

    // States
    const [registrations, setRegistrations] = useState([]);

    const [status, setStatus] = useState("Pending");

    const [search, setSearch] = useState("");

    const [selected, setSelected] = useState(null);

    const [showQr, setShowQr] = useState(false);

    const [showRegistrationForm, setShowRegistrationForm] =
        useState(false);

    const [loading, setLoading] = useState(true);

    const [processing, setProcessing] = useState(false);

    const [error, setError] = useState("");

    const [notice, setNotice] = useState("");

    // Custom confirmation dialog
    const [confirmDialog, setConfirmDialog] = useState(null);


    // QR Code
    const qrUrl = useMemo(
        () =>
            `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(registrationUrl)}`,
        []
    );


    // Center success message timer
    useEffect(() => {

        if (!notice) return;

        const timer = setTimeout(() => {
            setNotice("");
        }, 3000);

        return () => clearTimeout(timer);

    }, [notice]);


    // Load registrations
    const loadRegistrations = useCallback(async () => {

        setLoading(true);
        setError("");

        try {

            const data = await deliveryApi.getRegistrations(
                status,
                search
            );

            setRegistrations(
                Array.isArray(data) ? data : []
            );

        } catch (loadError) {

            setError(
                getApiErrorMessage(
                    loadError,
                    "Unable to load delivery registration requests."
                )
            );

        } finally {

            setLoading(false);

        }

    }, [status, search]);


    useEffect(() => {

        loadRegistrations();

    }, [loadRegistrations]);


    // Perform delivery registration actions
    const review = async (agent, action) => {

        if (!agent || processing) return;

        setError("");
        setNotice("");
        setProcessing(true);

        try {

            if (action === "approve") {

                await deliveryApi.approveRegistration(agent.id);

                setNotice(
                    `${agent.name} has been approved successfully.`
                );

            } else if (action === "reject") {

                await deliveryApi.rejectRegistration(agent.id);

                setNotice(
                    `${agent.name}'s registration has been rejected.`
                );

            } else if (action === "block") {

                await deliveryApi.blockAgent(agent.id);

                setNotice(
                    `${agent.name}'s delivery account has been blocked.`
                );

            } else if (action === "unblock") {

                // Uses the existing approval API.
                // Backend must allow blocked accounts to be re-approved.

                await deliveryApi.approveRegistration(agent.id);

                setNotice(
                    `${agent.name}'s delivery account has been unblocked.`
                );

            } else if (action === "remove") {

                await deliveryApi.removeRegistration(agent.id);

                setNotice(
                    `${agent.name}'s registration has been removed.`
                );

            }

            setSelected(null);

            await loadRegistrations();

        } catch (actionError) {

            setError(
                getApiErrorMessage(
                    actionError,
                    "Unable to update delivery registration."
                )
            );

        } finally {

            setProcessing(false);

        }

    };


    // Open custom confirmation dialog
    const handleConfirmation = (agent, action) => {

        setConfirmDialog({
            agent,
            action
        });

    };


    // Execute confirmed action
    const executeConfirmedAction = async () => {

        if (!confirmDialog || processing) return;

        const { agent, action } = confirmDialog;

        setConfirmDialog(null);

        await review(agent, action);

    };


    // Close confirmation dialog
    const closeConfirmation = () => {

        if (processing) return;

        setConfirmDialog(null);

    };


    // Action handlers
    const handleBlock = (agent) => {

        handleConfirmation(agent, "block");

    };

    const handleUnblock = (agent) => {

        handleConfirmation(agent, "unblock");

    };

    const handleRemove = (agent) => {

        handleConfirmation(agent, "remove");

    };


    // Confirmation title
    const getConfirmationTitle = () => {

        if (!confirmDialog) return "";

        switch (confirmDialog.action) {

            case "block":
                return "Block Delivery Boy?";

            case "unblock":
                return "Unblock Delivery Boy?";

            case "remove":
                return "Remove Delivery Boy?";

            default:
                return "Confirm Action";

        }

    };


    // Confirmation description
    const getConfirmationMessage = () => {

        if (!confirmDialog) return "";

        const name = confirmDialog.agent.name;

        switch (confirmDialog.action) {

            case "block":
                return `Are you sure you want to block ${name}? This delivery person will no longer be able to access their account.`;

            case "unblock":
                return `Are you sure you want to unblock ${name}? This delivery person will regain account access.`;

            case "remove":
                return `Are you sure you want to remove ${name}'s registration? This action may permanently delete the registration.`;

            default:
                return "Are you sure you want to continue?";

        }

    };


    // Main UI
    return (

        <section className="delivery-register">


            {/* PAGE HEADER */}

            <header className="delivery-register-heading">

                <div>

                    <h2>Delivery Register</h2>

                    <p>
                        Review delivery person applications
                        and approve access.
                    </p>

                </div>

                <button
                    type="button"
                    className="delivery-register-primary"
                    onClick={() => setShowQr(true)}
                >
                    Show registration QR code
                </button>

            </header>


            {/* SEARCH AND FILTER */}

            <div className="delivery-register-toolbar">

                <input
                    type="search"
                    aria-label="Search delivery registrations"
                    placeholder="Search by name or email..."
                    value={search}
                    onChange={(event) =>
                        setSearch(event.target.value)
                    }
                />

                <select
                    aria-label="Filter registrations"
                    value={status}
                    onChange={(event) =>
                        setStatus(event.target.value)
                    }
                >

                    <option value="Pending">
                        Pending
                    </option>

                    <option value="Approved">
                        Approved
                    </option>

                    <option value="Rejected">
                        Rejected
                    </option>

                    <option value="Blocked">
                        Blocked
                    </option>

                    <option value="all">
                        All registrations
                    </option>

                </select>

                <button
                    type="button"
                    onClick={loadRegistrations}
                    disabled={loading}
                >
                    Refresh
                </button>

            </div>


            {/* ERROR MESSAGE */}

            {error && (

                <div
                    className="delivery-register-error"
                    role="alert"
                >
                    {error}
                </div>

            )}


            {/* REGISTRATION TABLE */}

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

                                    <td>

                                        {agent.profile_photo ? (

                                            <img
                                                className="delivery-register-row-photo"
                                                src={profileUrl(
                                                    agent.profile_photo
                                                )}
                                                alt={`${agent.name} profile`}
                                            />

                                        ) : (

                                            <span>No photo</span>

                                        )}

                                    </td>

                                    <td>{agent.name}</td>

                                    <td>
                                        {maskEmail(agent.email)}
                                    </td>

                                    <td>
                                        {maskPhone(agent.phone)}
                                    </td>

                                    <td>
                                        {agent.delivery_number
                                            ? `#${agent.delivery_number}`
                                            : "—"}
                                    </td>

                                    <td>
                                        {agent.status === "Approved"
                                            ? (
                                                agent.availability_status ||
                                                "Offline"
                                            )
                                            : "—"}
                                    </td>

                                    <td>

                                        <span
                                            className={`delivery-register-status ${(agent.status || "").toLowerCase()}`}
                                        >
                                            {agent.status}
                                        </span>

                                    </td>

                                    <td className="delivery-register-actions">

                                        {/* VIEW */}

                                        <button
                                            type="button"
                                            onClick={() =>
                                                setSelected(agent)
                                            }
                                            disabled={processing}
                                        >
                                            View
                                        </button>


                                        {/* PENDING */}

                                        {agent.status === "Pending" && (

                                            <>

                                                <button
                                                    type="button"
                                                    className="approve"
                                                    disabled={processing}
                                                    onClick={() =>
                                                        review(agent, "approve")
                                                    }
                                                >
                                                    Approve
                                                </button>

                                                <button
                                                    type="button"
                                                    className="reject"
                                                    disabled={processing}
                                                    onClick={() =>
                                                        review(agent, "reject")
                                                    }
                                                >
                                                    Reject
                                                </button>

                                            </>

                                        )}


                                        {/* APPROVED - BLOCK */}

                                        {agent.status === "Approved" && (

                                            <button
                                                type="button"
                                                className="reject"
                                                disabled={processing}
                                                onClick={() =>
                                                    handleBlock(agent)
                                                }
                                            >
                                                Block
                                            </button>

                                        )}


                                        {/* BLOCKED - UNBLOCK */}

                                        {agent.status === "Blocked" && (

                                            <button
                                                type="button"
                                                className="unblock"
                                                disabled={processing}
                                                onClick={() =>
                                                    handleUnblock(agent)
                                                }
                                            >
                                                Unblock
                                            </button>

                                        )}


                                        {/* REMOVE */}

                                        <button
                                            type="button"
                                            className="remove"
                                            disabled={processing}
                                            onClick={() =>
                                                handleRemove(agent)
                                            }
                                        >
                                            Remove
                                        </button>

                                    </td>

                                </tr>

                            ))}


                            {registrations.length === 0 && (

                                <tr>

                                    <td colSpan="9">
                                        No registration requests found.
                                    </td>

                                </tr>

                            )}

                        </tbody>

                    </table>

                </div>

            )}


            {/* CUSTOM CENTER CONFIRMATION MODAL */}

            {confirmDialog && (

                <div
                    className="delivery-confirm-overlay"
                    onMouseDown={(event) => {

                        if (
                            event.target === event.currentTarget &&
                            !processing
                        ) {
                            closeConfirmation();
                        }

                    }}
                >

                    <div
                        className="delivery-confirm-box"
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="delivery-confirm-title"
                        aria-describedby="delivery-confirm-description"
                    >

                        <div className="delivery-confirm-icon">
                            !
                        </div>

                        <h3 id="delivery-confirm-title">

                            {getConfirmationTitle()}

                        </h3>

                        <p id="delivery-confirm-description">

                            {getConfirmationMessage()}

                        </p>

                        <div className="delivery-confirm-actions">

                            <button
                                type="button"
                                className="delivery-confirm-cancel"
                                onClick={closeConfirmation}
                                disabled={processing}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                className="delivery-confirm-yes"
                                onClick={executeConfirmedAction}
                                disabled={processing}
                            >

                                {processing
                                    ? "Processing..."
                                    : "Yes, Confirm"}

                            </button>

                        </div>

                    </div>

                </div>

            )}


            {/* CENTER SUCCESS MESSAGE */}

            {notice && (

                <div
                    className="delivery-success-overlay"
                    role="presentation"
                >

                    <div
                        className="delivery-success-card"
                        role="status"
                        aria-live="polite"
                    >

                        <div className="delivery-success-icon">
                            ✓
                        </div>

                        <h3>Success!</h3>

                        <p>{notice}</p>

                    </div>

                </div>

            )}


            {/* QR CODE MODAL */}

            {showQr && (

                <div
                    className="delivery-register-overlay"
                    role="presentation"
                    onMouseDown={(event) => {

                        if (event.target === event.currentTarget) {
                            setShowQr(false);
                        }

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

                        <h2 id="delivery-qr-title">
                            Delivery person registration
                        </h2>

                        <p>
                            Scan this code to open the registration form.
                        </p>

                        <a
                            className="delivery-register-qr-link"
                            href={registrationUrl}
                            onClick={(event) => {
                                event.preventDefault();
                                setShowRegistrationForm(true);
                            }}
                        >

                            <img
                                src={qrUrl}
                                alt="Delivery registration QR code"
                            />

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


            {/* REGISTRATION FORM MODAL */}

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
                            onClick={() =>
                                setShowRegistrationForm(false)
                            }
                        >
                            ×
                        </button>

                        <h2 id="delivery-registration-popup-title">
                            Delivery person registration
                        </h2>

                        <iframe
                            title="Delivery person registration form"
                            src={registrationUrl}
                        />

                    </section>

                </div>

            )}


            {/* DELIVERY PERSON DETAILS MODAL */}

            {selected && (

                <div
                    className="delivery-register-overlay"
                    role="presentation"
                    onMouseDown={(event) => {

                        if (event.target === event.currentTarget) {
                            setSelected(null);
                        }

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

                        <h2 id="delivery-review-title">
                            Registration Request
                        </h2>


                        {/* PROFILE PHOTO */}

                        {selected.profile_photo && (

                            <img
                                className="delivery-register-photo"
                                src={profileUrl(
                                    selected.profile_photo
                                )}
                                alt={`${selected.name} profile`}
                            />

                        )}


                        {/* PERSONAL DETAILS */}

                        <dl className="delivery-register-details">

                            <div>
                                <dt>Name</dt>
                                <dd>{selected.name}</dd>
                            </div>

                            <div>
                                <dt>Email</dt>
                                <dd>{maskEmail(selected.email)}</dd>
                            </div>

                            <div>
                                <dt>Phone</dt>
                                <dd>{maskPhone(selected.phone)}</dd>
                            </div>

                            <div>
                                <dt>Delivery number</dt>
                                <dd>
                                    {selected.delivery_number
                                        ? `#${selected.delivery_number}`
                                        : "Assigned after approval"}
                                </dd>
                            </div>

                            <div>
                                <dt>Availability</dt>
                                <dd>
                                    {selected.availability_status || "Offline"}
                                </dd>
                            </div>

                            <div>
                                <dt>Address</dt>
                                <dd>
                                    {selected.address || "Not supplied"}
                                </dd>
                            </div>

                            <div>
                                <dt>Aadhaar number</dt>
                                <dd>
                                    {selected.aadhaar_number || "Not supplied"}
                                </dd>
                            </div>

                            <div>
                                <dt>Driving licence</dt>
                                <dd>
                                    {selected.driving_license_number ||
                                        "Not supplied"}
                                </dd>
                            </div>

                            <div>
                                <dt>Licence expiry</dt>
                                <dd>
                                    {selected.driving_license_expiry ||
                                        "Not supplied"}
                                </dd>
                            </div>

                            <div>
                                <dt>Vehicle number</dt>
                                <dd>
                                    {selected.vehicle_number || "Not supplied"}
                                </dd>
                            </div>

                            <div>
                                <dt>Vehicle type</dt>
                                <dd>
                                    {selected.vehicle_type || "Not supplied"}
                                </dd>
                            </div>

                            <div>
                                <dt>Status</dt>
                                <dd>{selected.status}</dd>
                            </div>

                        </dl>


                        {/* PENDING ACTIONS */}

                        {selected.status === "Pending" && (

                            <div className="delivery-register-review-actions">

                                <button
                                    type="button"
                                    className="approve"
                                    disabled={processing}
                                    onClick={() =>
                                        review(selected, "approve")
                                    }
                                >
                                    Accept registration
                                </button>

                                <button
                                    type="button"
                                    className="reject"
                                    disabled={processing}
                                    onClick={() =>
                                        review(selected, "reject")
                                    }
                                >
                                    Reject
                                </button>

                            </div>

                        )}


                        {/* APPROVED - BLOCK */}

                        {selected.status === "Approved" && (

                            <button
                                type="button"
                                className="reject"
                                disabled={processing}
                                onClick={() =>
                                    handleBlock(selected)
                                }
                            >
                                Block account
                            </button>

                        )}


                        {/* BLOCKED - UNBLOCK */}

                        {selected.status === "Blocked" && (

                            <button
                                type="button"
                                className="unblock"
                                disabled={processing}
                                onClick={() =>
                                    handleUnblock(selected)
                                }
                            >
                                Unblock account
                            </button>

                        )}


                        {/* REMOVE */}

                        <button
                            type="button"
                            className="remove"
                            disabled={processing}
                            onClick={() =>
                                handleRemove(selected)
                            }
                        >
                            Remove registration
                        </button>

                    </section>

                </div>

            )}

        </section>

    );

}

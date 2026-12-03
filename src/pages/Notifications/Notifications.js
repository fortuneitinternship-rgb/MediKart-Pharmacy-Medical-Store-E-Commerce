import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    FaBell,
    FaCheckCircle,
    FaTrash,
} from "react-icons/fa";
import {
    deleteNotification,
    getNotifications,
    markNotificationRead,
} from "../../api/submissionsApi";
import { getApiErrorMessage } from "../../services/api";
import "./Notifications.css";

const formatTime = (value) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Date not available";
    return new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
    }).format(date);
};

const Notifications = () => {
    const [notifications, setNotifications] = useState([]);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const unreadCount = notifications.filter((item) => !item.is_read).length;

    useEffect(() => {
        getNotifications()
            .then(setNotifications)
            .catch((loadError) => {
                setError(getApiErrorMessage(loadError, "Unable to load notifications."));
            })
            .finally(() => setLoading(false));
    }, []);

    const markAsRead = async (item) => {
        setError("");
        try {
            const updated = await markNotificationRead(item.id);
            setNotifications((current) => current.map((notification) =>
                notification.id === updated.id ? updated : notification
            ));
        } catch (updateError) {
            setError(getApiErrorMessage(updateError, "Could not update this notification."));
        }
    };

    const removeNotification = async (id) => {
        setError("");
        try {
            await deleteNotification(id);
            setNotifications((current) => current.filter((item) => item.id !== id));
        } catch (deleteError) {
            setError(getApiErrorMessage(deleteError, "Could not delete this notification."));
        }
    };

    return (
        <div className="notifications-page">
            <div className="notifications-header">
                <h2>
                    <FaBell /> Notifications
                    {unreadCount > 0 && <span className="notification-unread-count">{unreadCount} new</span>}
                </h2>
            </div>
            {error && <p role="alert">{error}</p>}
            {loading ? (
                <p>Loading notifications...</p>
            ) : !error && notifications.length === 0 ? (
                <div className="empty-notification">
                    <FaBell />
                    <h3>No Notifications Found</h3>
                </div>
            ) : notifications.map((item) => (
                <div
                    className={`notification-card ${item.is_read ? "is-read" : "is-unread"}`}
                    key={item.id}
                >
                    <div className="notification-icon">
                        {item.is_read ? <FaCheckCircle /> : <FaBell />}
                    </div>
                    <div className="notification-content">
                        <h3>{item.title}</h3>
                        <p>{item.message}</p>
                        <small>{formatTime(item.created_at)}</small>
                        {item.link && (
                            <p><Link to={item.link}>View recommended products</Link></p>
                        )}
                        {!item.is_read && (
                            <button type="button" onClick={() => markAsRead(item)}>
                                Mark as read
                            </button>
                        )}
                    </div>
                    <button
                        className="delete-notification"
                        onClick={() => removeNotification(item.id)}
                        aria-label={`Delete ${item.title}`}
                    >
                        <FaTrash />
                    </button>
                </div>
            ))}
        </div>
    );
};

export default Notifications;

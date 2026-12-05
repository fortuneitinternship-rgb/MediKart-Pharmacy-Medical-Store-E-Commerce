import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    deliveryPortalApi,
    getDeliveryApiError,
} from "../services/deliveryPortalApi";
import "./DeliveryPortal.css";

export default function DeliveryLogin() {
    const navigate = useNavigate();
    const [credentials, setCredentials] = useState({ email: "", password: "" });
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");
        setLoading(true);
        try {
            const result = await deliveryPortalApi.login(credentials);
            localStorage.setItem("delivery_access_token", result.access_token);
            localStorage.setItem("delivery_agent_name", result.name);
            navigate("/delivery", { replace: true });
        } catch (loginError) {
            setError(getDeliveryApiError(loginError, "Unable to log in."));
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="delivery-auth-page">
            <form className="delivery-auth-card" onSubmit={handleSubmit}>
                <h1>Delivery person login</h1>
                <p>Sign in to view your assigned MediKart deliveries.</p>
                <label htmlFor="delivery-email">Email</label>
                <input
                    id="delivery-email"
                    type="email"
                    autoComplete="username"
                    required
                    value={credentials.email}
                    onChange={(event) => setCredentials({
                        ...credentials,
                        email: event.target.value,
                    })}
                />
                <label htmlFor="delivery-password">Password</label>
                <input
                    id="delivery-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    maxLength={72}
                    value={credentials.password}
                    onChange={(event) => setCredentials({
                        ...credentials,
                        password: event.target.value,
                    })}
                />
                {error && <p className="delivery-error" role="alert">{error}</p>}
                <button type="submit" disabled={loading}>
                    {loading ? "Signing in..." : "Sign in"}
                </button>
                <Link to="/delivery/register">Apply as a delivery partner</Link>
                <Link to="/">Back to MediKart</Link>
            </form>
        </main>
    );
}

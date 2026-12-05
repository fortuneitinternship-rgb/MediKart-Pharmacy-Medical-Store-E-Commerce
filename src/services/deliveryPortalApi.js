import axios from "axios";

const client = axios.create({
    baseURL: process.env.REACT_APP_API_URL || "http://127.0.0.1:8000",
});

const withToken = (token) => ({ headers: { Authorization: `Bearer ${token}` } });

export const deliveryPortalApi = {
    register: async (formData) => {
        const response = await client.post("/api/delivery/register", formData, {
            headers: { "Content-Type": "multipart/form-data" },
        });
        return response.data;
    },

    login: async (credentials) => {
        const response = await client.post("/api/delivery/login", credentials);
        return response.data;
    },

    // Deliveries Packed or later that any approved delivery partner can act on.
    getQueue: async (token) => {
        const response = await client.get("/api/delivery/queue", withToken(token));
        return response.data;
    },

    decideDelivery: async (deliveryId, decision, token) => {
        const response = await client.post(
            `/api/delivery/deliveries/${deliveryId}/decision`,
            { decision },
            withToken(token),
        );
        return response.data;
    },

    updateAvailability: async (availability_status, token) => {
        const response = await client.patch(
            "/api/delivery/availability",
            { availability_status },
            withToken(token),
        );
        return response.data;
    },

    updateStatus: async (deliveryId, status, token) => {
        const response = await client.patch(
            `/api/delivery/deliveries/${deliveryId}/status`,
            { status },
            withToken(token),
        );
        return response.data;
    },

    getNotifications: async (token) => {
        const response = await client.get("/api/delivery/notifications", withToken(token));
        return response.data;
    },

    markNotificationRead: async (notificationId, token) => {
        const response = await client.patch(
            `/api/delivery/notifications/${notificationId}/read`,
            {},
            withToken(token),
        );
        return response.data;
    },
};

export const getDeliveryApiError = (error, fallback) => {
    const detail = error.response?.data?.detail;
    return typeof detail === "string" ? detail : fallback;
};

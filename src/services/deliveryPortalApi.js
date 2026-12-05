import axios from "axios";

const client = axios.create({
    baseURL: process.env.REACT_APP_API_URL || "http://127.0.0.1:8000",
});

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

    getAssigned: async (token) => {
        const response = await client.get("/api/delivery/assigned", {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    },

    verifyOTP: async (id, otp, token) => {
        const response = await client.post(
            `/api/delivery/${id}/verify-otp`,
            { otp },
            { headers: { Authorization: `Bearer ${token}` } },
        );
        return response.data;
    },
};

export const getDeliveryApiError = (error, fallback) => {
    const detail = error.response?.data?.detail;
    return typeof detail === "string" ? detail : fallback;
};

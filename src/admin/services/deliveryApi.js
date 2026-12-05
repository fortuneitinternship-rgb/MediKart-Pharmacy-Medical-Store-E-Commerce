import api from "../../services/api";

export const deliveryApi = {
    getAll: async (search = "", status = "") => {
        const response = await api.get("/api/admin/deliveries/", {
            params: { search, status },
        });
        return response.data;
    },

    getStats: async () => {
        const response = await api.get("/api/admin/deliveries/stats");
        return response.data;
    },

    getAgents: async () => {
        const response = await api.get("/api/admin/deliveries/agents");
        return response.data;
    },

    getRegistrations: async (status = "Pending", search = "") => {
        const response = await api.get("/api/admin/deliveries/registrations", {
            params: { status, search },
        });
        return response.data;
    },

    approveRegistration: async (id) => {
        const response = await api.post(
            `/api/admin/deliveries/registrations/${id}/approve`,
        );
        return response.data;
    },

    rejectRegistration: async (id) => {
        const response = await api.post(
            `/api/admin/deliveries/registrations/${id}/reject`,
        );
        return response.data;
    },

    blockAgent: async (id) => {
        const response = await api.post(
            `/api/admin/deliveries/registrations/${id}/block`,
        );
        return response.data;
    },

    createAgent: async (data) => {
        const response = await api.post("/api/admin/deliveries/agents", data);
        return response.data;
    },

    sendOTP: async (id) => {
        const response = await api.post(`/api/admin/deliveries/${id}/send-otp`);
        return response.data;
    },

    getById: async (id) => {
        const response = await api.get(`/api/admin/deliveries/${id}`);
        return response.data;
    },

    create: async (data) => {
        const response = await api.post("/api/admin/deliveries/", data);
        return response.data;
    },

    update: async (id, data) => {
        const response = await api.patch(`/api/admin/deliveries/${id}`, data);
        return response.data;
    },

    delete: async (id) => {
        const response = await api.delete(`/api/admin/deliveries/${id}`);
        return response.data;
    },
};

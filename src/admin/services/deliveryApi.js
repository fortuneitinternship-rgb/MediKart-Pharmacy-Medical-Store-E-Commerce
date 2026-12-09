import api from "../../services/api";

export const deliveryApi = {
    getAll: async (search = "", status = "") => {
        const response = await api.get("/api/admin/deliveries/", {
            params: { search, status },
        });
        return response.data;
    },

    getPartners: async (status = "all") => {
        const response = await api.get("/api/admin/deliveries/partners", { params: { status } });
        return response.data;
    },

    getAvailablePartners: async () => {
        const response = await api.get("/api/admin/deliveries/partners/available");
        return response.data;
    },

    assignPartner: async (deliveryId, deliveryPartnerId) => {
        const response = await api.post(`/api/admin/deliveries/${deliveryId}/assign`, {
            delivery_partner_id: Number(deliveryPartnerId),
        });
        return response.data;
    },

    getStats: async () => {
        const response = await api.get("/api/admin/deliveries/stats");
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

    removeRegistration: async (id) => {
        const response = await api.delete(`/api/admin/deliveries/registrations/${id}`);
        return response.data;
    },

    blockAgent: async (id) => {
        const response = await api.post(
            `/api/admin/deliveries/registrations/${id}/block`,
        );
        return response.data;
    },

    getById: async (id) => {
        const response = await api.get(`/api/admin/deliveries/${id}`);
        return response.data;
    },

    update: async (id, data) => {
        const response = await api.patch(`/api/admin/deliveries/${id}`, data);
        return response.data;
    },
};

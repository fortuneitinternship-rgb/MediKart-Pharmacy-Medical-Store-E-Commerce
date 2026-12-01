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

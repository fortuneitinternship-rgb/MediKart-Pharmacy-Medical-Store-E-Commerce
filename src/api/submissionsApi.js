import api from "../services/api";

export const submitContactMessage = async (message) => {
    const response = await api.post("/api/contact/messages", message);
    return response.data;
};

export const getReviews = async (filters = {}) => {
    const response = await api.get("/api/reviews", { params: filters });
    return response.data;
};

export const submitReview = async (review) => {
    const response = await api.post("/api/reviews", review);
    return response.data;
};

export const submitOrderFeedback = async (feedback) => {
    const response = await api.post("/api/feedback", feedback);
    return response.data;
};

export const uploadPrescription = async (file, videoProof) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("video_proof", videoProof);
    const response = await api.post("/api/prescriptions", formData, {
        headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
};

export const getPrescriptions = async () => {
    const response = await api.get("/api/prescriptions");
    return response.data;
};

export const getNotifications = async () => {
    const response = await api.get("/api/notifications");
    return response.data;
};

export const markNotificationRead = async (id) => {
    const response = await api.patch(`/api/notifications/${id}/read`);
    return response.data;
};

export const deleteNotification = async (id) => {
    await api.delete(`/api/notifications/${id}`);
};

export const getHealthRecords = async () => {
    const response = await api.get("/api/health-records");
    return response.data;
};

export const addHealthRecord = async (record) => {
    const response = await api.post("/api/health-records", record);
    return response.data;
};

export const deleteHealthRecord = async (recordId) => {
    const response = await api.delete(`/api/health-records/${recordId}`);
    return response.data;
};

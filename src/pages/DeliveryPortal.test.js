import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import DeliveryPortal from "./DeliveryPortal";
import { deliveryPortalApi } from "../services/deliveryPortalApi";

jest.mock("../services/deliveryPortalApi", () => ({
    deliveryPortalApi: {
        getQueue: jest.fn(),
        updateStatus: jest.fn(),
        getNotifications: jest.fn(),
        markNotificationRead: jest.fn(),
    },
    getDeliveryApiError: (error, fallback) => error.response?.data?.detail || fallback,
}));
jest.mock("./DeliveryPortal.css", () => ({}));

const shippedDelivery = {
    id: 8, order_id: 108, order_number: "MK-108", tracking_id: "MKD-108",
    customer_name: "Customer One", customer_phone: "9876543210",
    delivery_address: "12 MG Road, Hyderabad", status: "Shipped",
    next_statuses: ["Out for Delivery", "Delivery Failed"],
};

const renderPortal = () => render(<BrowserRouter><DeliveryPortal /></BrowserRouter>);

beforeEach(() => {
    jest.clearAllMocks();
    localStorage.setItem("delivery_access_token", "delivery-token");
    localStorage.setItem("delivery_agent_name", "Ravi Rider");
    deliveryPortalApi.getQueue.mockResolvedValue([shippedDelivery]);
    deliveryPortalApi.getNotifications.mockResolvedValue([
        { id: 1, title: "Order MK-108: Packed", message: "Pick it up", is_read: false },
    ]);
    deliveryPortalApi.updateStatus.mockResolvedValue({});
    deliveryPortalApi.markNotificationRead.mockResolvedValue({});
});

afterEach(() => localStorage.clear());

test("shows the queue with masked phone and only the allowed next actions", async () => {
    renderPortal();
    expect(await screen.findByText("MK-108")).toBeInTheDocument();
    expect(screen.getByText("9XXXX10")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mark Out for Delivery" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mark Delivery Failed" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mark Delivered" })).not.toBeInTheDocument();
});

test("partner updates a delivery status through the portal API", async () => {
    renderPortal();
    fireEvent.click(await screen.findByRole("button", { name: "Mark Out for Delivery" }));
    await waitFor(() =>
        expect(deliveryPortalApi.updateStatus).toHaveBeenCalledWith(8, "Out for Delivery", "delivery-token")
    );
});

test("shows admin messages and marks them as read", async () => {
    renderPortal();
    expect(await screen.findByText("Order MK-108: Packed")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Mark as read" }));
    await waitFor(() =>
        expect(deliveryPortalApi.markNotificationRead).toHaveBeenCalledWith(1, "delivery-token")
    );
});

test("shows an empty message when nothing is in the queue", async () => {
    deliveryPortalApi.getQueue.mockResolvedValue([]);
    renderPortal();
    expect(await screen.findByText(/No deliveries are waiting/)).toBeInTheDocument();
});

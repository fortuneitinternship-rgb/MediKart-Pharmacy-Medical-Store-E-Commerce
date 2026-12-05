import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import DeliveryPortal from "./DeliveryPortal";
import { deliveryPortalApi } from "../services/deliveryPortalApi";

jest.mock("../services/deliveryPortalApi", () => ({
    deliveryPortalApi: {
        getAssigned: jest.fn(),
        verifyOTP: jest.fn(),
    },
    getDeliveryApiError: (error, fallback) =>
        error.response?.data?.detail || fallback,
}));

jest.mock("./DeliveryPortal.css", () => ({}));

const assignedDelivery = {
    id: 8,
    order_id: 108,
    order_number: "MK-108",
    tracking_id: "MKD-108",
    customer_name: "Customer One",
    customer_phone: "9876543210",
    delivery_address: "12 MG Road, Hyderabad",
    status: "Out for Delivery",
};

beforeEach(() => {
    localStorage.setItem("delivery_access_token", "delivery-token");
    localStorage.setItem("delivery_agent_name", "Partner One");
    deliveryPortalApi.getAssigned.mockResolvedValue([assignedDelivery]);
    deliveryPortalApi.verifyOTP.mockResolvedValue({
        message: "Delivery confirmed.",
        status: "Delivered",
    });
});

test("delivery person submits customer code to verify delivery", async () => {
    render(
        <BrowserRouter>
            <DeliveryPortal />
        </BrowserRouter>,
    );

    expect(await screen.findByText("MK-108")).toBeInTheDocument();
    const codeInput = screen.getByLabelText(
        "Enter the customer's 6-digit email code",
    );
    fireEvent.change(codeInput, { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", {
        name: "Verify & mark delivered",
    }));

    await waitFor(() => {
        expect(deliveryPortalApi.verifyOTP).toHaveBeenCalledWith(
            8,
            "123456",
            "delivery-token",
        );
    });
});

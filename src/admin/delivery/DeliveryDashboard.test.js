import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import DeliveryDashboard from "./DeliveryDashboard";
import { deliveryApi } from "../services/deliveryApi";

jest.mock("../services/deliveryApi", () => ({
    deliveryApi: { getStats: jest.fn(), getAll: jest.fn(), update: jest.fn() },
}));
jest.mock("../../services/api", () => ({
    getApiErrorMessage: (error, fallback) => error?.message || fallback,
}));
jest.mock("./Delivery.css", () => ({}));

const stats = {
    total: 2, order_placed: 1, order_confirmed: 0, packed: 1, shipped: 0,
    out_for_delivery: 0, delivery_failed: 0, delivered: 0, cancelled: 0,
};

const packedDelivery = {
    id: 1, order_id: 10, order_number: "MK-10", tracking_id: "MKD-10",
    customer_name: "Asha", customer_phone: "9182513854", delivery_person: null,
    status: "Packed",
};

const placedDelivery = { ...packedDelivery, id: 2, order_number: "MK-11", status: "Order Placed" };

beforeEach(() => {
    jest.clearAllMocks();
    deliveryApi.getStats.mockResolvedValue(stats);
    deliveryApi.getAll.mockResolvedValue([packedDelivery, placedDelivery]);
    deliveryApi.update.mockResolvedValue({});
});

test("shows the six workflow statuses in the filter and masked customer phone", async () => {
    render(<DeliveryDashboard />);
    expect(await screen.findByText("MK-10")).toBeInTheDocument();
    expect(screen.getAllByText("9XXXX54")).toHaveLength(2);
    const filter = screen.getByDisplayValue("All Statuses");
    expect(filter).toHaveTextContent("Order Placed");
    expect(filter).toHaveTextContent("Delivery Failed");
});

test("admin can move a packed delivery to shipped using the workflow", async () => {
    render(<DeliveryDashboard />);
    await screen.findByText("MK-10");
    const select = screen.getByLabelText("Update status for MK-10");
    expect(select).not.toBeDisabled();
    expect(select).toHaveTextContent("Shipped");
    fireEvent.change(select, { target: { value: "Shipped" } });
    await waitFor(() =>
        expect(deliveryApi.update).toHaveBeenCalledWith(1, { status: "Shipped" })
    );
});

test("order placed deliveries cannot skip to packed", async () => {
    render(<DeliveryDashboard />);
    await screen.findByText("MK-11");
    const select = screen.getByLabelText("Update status for MK-11");
    expect(select).toHaveTextContent("Order Confirmed");
    expect(select).not.toHaveTextContent("Packed");
});

test("shows the load error when the delivery list fails", async () => {
    deliveryApi.getAll.mockRejectedValue(new Error("Server down"));
    render(<DeliveryDashboard />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Server down");
});

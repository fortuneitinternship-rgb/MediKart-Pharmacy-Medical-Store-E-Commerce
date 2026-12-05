import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import DeliveryDetails from "./DeliveryDetails";
import { deliveryApi } from "../services/deliveryApi";

jest.mock("../services/deliveryApi", () => ({
    deliveryApi: { getById: jest.fn() },
}));

const renderAt = (id) => render(
    <MemoryRouter initialEntries={[`/admin/deliveries/${id}`]}>
        <Routes>
            <Route path="/admin/deliveries/:id" element={<DeliveryDetails />} />
        </Routes>
    </MemoryRouter>
);

test("shows masked phone and the current workflow step", async () => {
    deliveryApi.getById.mockResolvedValue({
        id: 1, order_id: 25, order_number: "MK-25", tracking_id: "MKD-25",
        customer_name: "Asha", customer_phone: "9182513854", delivery_person: "Ravi",
        delivery_address: "Hyderabad", status: "Shipped", estimated_delivery: null,
    });
    renderAt(1);
    expect(await screen.findByText(/Tracking ID: MKD-25/)).toBeInTheDocument();
    expect(screen.getByText(/9XXXX54/)).toBeInTheDocument();
    expect(screen.getByText("Current Status: Shipped")).toBeInTheDocument();
    expect(deliveryApi.getById).toHaveBeenCalledWith("1");
});

test("shows an error when the delivery cannot be loaded", async () => {
    deliveryApi.getById.mockRejectedValue(new Error("Delivery not found"));
    renderAt(99);
    expect(await screen.findByText("Delivery not found")).toBeInTheDocument();
});

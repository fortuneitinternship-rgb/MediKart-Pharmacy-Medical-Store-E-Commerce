import React from "react";
import { render, screen } from "@testing-library/react";
import DeliveryList from "./DeliveryList";
import { deliveryApi } from "../services/deliveryApi";

jest.mock("../services/deliveryApi", () => ({
    deliveryApi: { getStats: jest.fn(), getAll: jest.fn(), update: jest.fn() },
}));
jest.mock("../../services/api", () => ({
    getApiErrorMessage: (error, fallback) => error?.message || fallback,
}));
jest.mock("./Delivery.css", () => ({}));

test("renders the delivery management list", async () => {
    deliveryApi.getStats.mockResolvedValue({ total: 0 });
    deliveryApi.getAll.mockResolvedValue([]);
    render(<DeliveryList />);
    expect(await screen.findByText("Delivery Management")).toBeInTheDocument();
    expect(await screen.findByText("No deliveries found.")).toBeInTheDocument();
});

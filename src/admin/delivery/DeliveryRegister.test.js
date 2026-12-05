import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import DeliveryRegister from "./DeliveryRegister";
import { deliveryApi } from "../services/deliveryApi";

jest.mock("../services/deliveryApi", () => ({
    deliveryApi: {
        getRegistrations: jest.fn(),
        approveRegistration: jest.fn(),
        rejectRegistration: jest.fn(),
        blockAgent: jest.fn(),
    },
}));

jest.mock("../../services/api", () => ({
    getApiErrorMessage: (error, fallback) =>
        error?.message || fallback,
}));

jest.mock("./DeliveryRegister.css", () => ({}));

const applicant = {
    id: 17,
    name: "Sam Delivery",
    email: "sam@example.com",
    phone: "9876543210",
    address: "221B New Delhi",
    profile_photo: "/uploads/delivery/profiles/sam.png",
    status: "Pending",
    is_active: false,
};

beforeEach(() => {
    jest.clearAllMocks();
    deliveryApi.getRegistrations.mockResolvedValue([applicant]);
    deliveryApi.approveRegistration.mockResolvedValue({
        ...applicant,
        status: "Approved",
        is_active: true,
    });
    deliveryApi.rejectRegistration.mockResolvedValue({});
    deliveryApi.blockAgent.mockResolvedValue({});
});

test("shows delivery registration details and approves the applicant", async () => {
    render(<DeliveryRegister />);

    expect(await screen.findByText("XXXX@example.com")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "View" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("221B New Delhi");
    expect(screen.getByRole("dialog")).toHaveTextContent("9XXXX10");
    fireEvent.click(screen.getByRole("button", {
        name: "Accept registration",
    }));

    await waitFor(() => {
        expect(deliveryApi.approveRegistration).toHaveBeenCalledWith(17);
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
        "can now sign in",
    );
});

test("shows the registration QR code in a popup", async () => {
    render(<DeliveryRegister />);

    fireEvent.click(screen.getByRole("button", {
        name: "Show registration QR code",
    }));

    expect((await screen.findAllByRole("dialog")).length).toBeGreaterThan(0);
    expect(screen.getByAltText("QR code for delivery person registration"))
        .toBeInTheDocument();
    expect(screen.getByRole("link", {
        name: "Open registration form",
    }).getAttribute("href")).toMatch(/\/delivery\/register$/);
    fireEvent.click(screen.getByRole("link", {
        name: "Open registration form",
    }));
    expect(screen.getAllByRole("dialog", {
        name: "Delivery person registration",
    }).length).toBeGreaterThan(0);
    expect(screen.getByTitle("Delivery person registration form").getAttribute("src")).toMatch(/\/delivery\/register$/);
});

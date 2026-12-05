import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import DeliveryRegistration from "./DeliveryRegistration";
import { deliveryPortalApi } from "../services/deliveryPortalApi";

jest.mock("../services/deliveryPortalApi", () => ({
    deliveryPortalApi: {
        register: jest.fn(),
    },
    getDeliveryApiError: (error, fallback) =>
        error.response?.data?.detail || fallback,
}));

jest.mock("./DeliveryPortal.css", () => ({}));

beforeEach(() => {
    jest.clearAllMocks();
    deliveryPortalApi.register.mockResolvedValue({
        message: "Registration submitted. You can sign in after admin approval.",
        status: "Pending",
    });
    URL.createObjectURL = jest.fn(() => "blob:profile-preview");
    URL.revokeObjectURL = jest.fn();
});

const fillRegistrationForm = (password, confirmation) => {
    const values = {
        "Full name": "Delivery Partner",
        "Email address": "partner@example.com",
        Password: password,
        "Confirm password": confirmation,
        Address: "221B New Delhi",
        "Phone number": "9876543210",
    };
    Object.entries(values).forEach(([label, value]) => {
        fireEvent.change(screen.getByLabelText(label), {
            target: { value },
        });
    });
    const photo = new File(["photo"], "partner.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText("Profile photo"), {
        target: { files: [photo] },
    });
};

test("validates the password confirmation before registering", async () => {
    render(
        <MemoryRouter>
            <DeliveryRegistration />
        </MemoryRouter>,
    );

    fillRegistrationForm("secure-password", "different-password");
    fireEvent.click(screen.getByRole("button", {
        name: "Submit registration",
    }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
        "Password and confirmation do not match.",
    );
    expect(deliveryPortalApi.register).not.toHaveBeenCalled();
});

test("submits delivery partner details and profile photo", async () => {
    render(
        <MemoryRouter>
            <DeliveryRegistration />
        </MemoryRouter>,
    );

    fillRegistrationForm("secure-password", "secure-password");
    fireEvent.click(screen.getByRole("button", {
        name: "Submit registration",
    }));

    await waitFor(() => {
        expect(deliveryPortalApi.register).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
        "sign in after admin approval",
    );
});

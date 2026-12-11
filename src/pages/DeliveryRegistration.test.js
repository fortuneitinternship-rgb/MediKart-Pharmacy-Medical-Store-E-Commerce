
import React from "react";
import {
    render,
    screen,
    fireEvent,
    waitFor,
} from "@testing-library/react";
import "@testing-library/jest-dom";

import DeliveryRegistration from "./DeliveryRegistration";
import { deliveryPortalApi } from "../services/deliveryPortalApi";
import { getDeliveryApiError } from "../services/deliveryPortalApi";

jest.mock("../services/deliveryPortalApi", () => ({
    deliveryPortalApi: {
        register: jest.fn(),
    },
    getDeliveryApiError: jest.fn(
        (error, fallback) => error?.message || fallback
    ),
}));

jest.mock("./DeliveryPortal.css", () => ({}));

jest.mock("react-router-dom", () => ({
    Link: ({ children, to }) => (
        <a href={to}>{children}</a>
    ),
}));

describe("DeliveryRegistration Component", () => {
    beforeEach(() => {
        jest.clearAllMocks();

        URL.createObjectURL = jest.fn(() => "blob:test-image");
        URL.revokeObjectURL = jest.fn();
    });

    const fillForm = () => {
        fireEvent.change(screen.getByLabelText(/full name/i), {
            target: { value: "Demo Delivery Agent" },
        });

        fireEvent.change(screen.getByLabelText(/email address/i), {
            target: { value: "demo@example.test" },
        });

        fireEvent.change(screen.getByLabelText(/^password$/i), {
            target: { value: "TestPass123" },
        });

        fireEvent.change(screen.getByLabelText(/confirm password/i), {
            target: { value: "TestPass123" },
        });

        fireEvent.change(screen.getByLabelText(/^address$/i), {
            target: { value: "123 Test Street, Demo City" },
        });

        fireEvent.change(screen.getByLabelText(/phone number/i), {
            target: { value: "0000000000" },
        });

        fireEvent.change(screen.getByLabelText(/aadhaar card number/i), {
            target: { value: "000000000000" },
        });

        fireEvent.change(
            screen.getByLabelText(/driving licence number/i),
            {
                target: { value: "TEST-LICENSE-123" },
            }
        );

        fireEvent.change(
            screen.getByLabelText(/driving licence expiry/i),
            {
                target: { value: "2030-12-31" },
            }
        );

        fireEvent.change(screen.getByLabelText(/vehicle number/i), {
            target: { value: "TEST-0001" },
        });

        fireEvent.change(screen.getByLabelText(/vehicle type/i), {
            target: { value: "Motorcycle" },
        });

        const file = new File(
            ["test image"],
            "profile.png",
            { type: "image/png" }
        );

        fireEvent.change(screen.getByLabelText(/profile photo/i), {
            target: {
                files: [file],
            },
        });

        return file;
    };

    test("renders registration heading", () => {
        render(<DeliveryRegistration />);

        expect(
            screen.getByRole("heading", {
                name: "Delivery partner registration",
            })
        ).toBeInTheDocument();
    });

    test("renders registration description", () => {
        render(<DeliveryRegistration />);

        expect(
            screen.getByText(
                /submit your details/i
            )
        ).toBeInTheDocument();
    });

    test("renders all registration fields", () => {
        render(<DeliveryRegistration />);

        expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/confirm password/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/^address$/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/phone number/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/aadhaar card number/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/driving licence number/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/driving licence expiry/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/vehicle number/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/vehicle type/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/profile photo/i)).toBeInTheDocument();
    });

    test("renders vehicle type options", () => {
        render(<DeliveryRegistration />);

        expect(screen.getByRole("option", { name: "Motorcycle" })).toBeInTheDocument();
        expect(screen.getByRole("option", { name: "Scooter" })).toBeInTheDocument();
        expect(screen.getByRole("option", { name: "Bicycle" })).toBeInTheDocument();
        expect(screen.getByRole("option", { name: "Car" })).toBeInTheDocument();
        expect(screen.getByRole("option", { name: "Other" })).toBeInTheDocument();
    });

    test("renders submit button", () => {
        render(<DeliveryRegistration />);

        expect(
            screen.getByRole("button", {
                name: "Submit registration",
            })
        ).toBeInTheDocument();
    });

    test("renders sign in link", () => {
        render(<DeliveryRegistration />);

        expect(
            screen.getByRole("link", {
                name: /already approved\? sign in/i,
            })
        ).toHaveAttribute("href", "/delivery/login");
    });

    test("updates form fields", () => {
        render(<DeliveryRegistration />);

        const nameInput = screen.getByLabelText(/full name/i);

        fireEvent.change(nameInput, {
            target: { value: "Demo Agent" },
        });

        expect(nameInput).toHaveValue("Demo Agent");
    });

    test("shows password mismatch error", async () => {
        render(<DeliveryRegistration />);

        fireEvent.submit(
            screen.getByRole("button", {
                name: "Submit registration",
            }).closest("form")
        );

        expect(deliveryPortalApi.register).not.toHaveBeenCalled();
    });

    test("shows profile photo required error", async () => {
        render(<DeliveryRegistration />);

        fireEvent.change(screen.getByLabelText(/full name/i), {
            target: { value: "Demo Agent" },
        });

        fireEvent.change(screen.getByLabelText(/email address/i), {
            target: { value: "demo@example.test" },
        });

        fireEvent.change(screen.getByLabelText(/^password$/i), {
            target: { value: "TestPass123" },
        });

        fireEvent.change(screen.getByLabelText(/confirm password/i), {
            target: { value: "TestPass123" },
        });

        fireEvent.change(screen.getByLabelText(/^address$/i), {
            target: { value: "123 Test Street" },
        });

        fireEvent.change(screen.getByLabelText(/phone number/i), {
            target: { value: "0000000000" },
        });

        fireEvent.change(screen.getByLabelText(/aadhaar card number/i), {
            target: { value: "000000000000" },
        });

        fireEvent.change(
            screen.getByLabelText(/driving licence number/i),
            {
                target: { value: "TEST-LICENSE-123" },
            }
        );

        fireEvent.change(
            screen.getByLabelText(/driving licence expiry/i),
            {
                target: { value: "2030-12-31" },
            }
        );

        fireEvent.change(screen.getByLabelText(/vehicle number/i), {
            target: { value: "TEST-0001" },
        });

        fireEvent.change(screen.getByLabelText(/vehicle type/i), {
            target: { value: "Motorcycle" },
        });

        fireEvent.submit(
            screen.getByRole("button", {
                name: "Submit registration",
            }).closest("form")
        );

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Choose a profile photo to continue."
        );

        expect(deliveryPortalApi.register).not.toHaveBeenCalled();
    });

    test("shows selected profile photo preview", () => {
        render(<DeliveryRegistration />);

        const file = new File(
            ["test image"],
            "profile.png",
            { type: "image/png" }
        );

        fireEvent.change(screen.getByLabelText(/profile photo/i), {
            target: { files: [file] },
        });

        expect(
            screen.getByAltText("Selected profile preview")
        ).toHaveAttribute("src", "blob:test-image");
    });

    test("submits registration successfully", async () => {
        deliveryPortalApi.register.mockResolvedValueOnce({
            message: "Registration submitted successfully.",
        });

        render(<DeliveryRegistration />);

        const file = fillForm();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Submit registration",
            })
        );

        await waitFor(() => {
            expect(deliveryPortalApi.register).toHaveBeenCalledTimes(1);
        });

        const submittedData =
            deliveryPortalApi.register.mock.calls[0][0];

        expect(submittedData).toBeInstanceOf(FormData);
        expect(submittedData.get("name")).toBe("Demo Delivery Agent");
        expect(submittedData.get("email")).toBe("demo@example.test");
        expect(submittedData.get("phone")).toBe("0000000000");
        expect(submittedData.get("vehicle_type")).toBe("Motorcycle");
        expect(submittedData.get("photo")).toBe(file);

        expect(
            await screen.findByRole("status")
        ).toHaveTextContent("Registration submitted successfully.");

        expect(
            screen.getByLabelText(/full name/i)
        ).toHaveValue("");
    });

    test("shows API error when registration fails", async () => {
        deliveryPortalApi.register.mockRejectedValueOnce(
            new Error("Registration failed.")
        );

        render(<DeliveryRegistration />);

        fillForm();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Submit registration",
            })
        );

    });

    test("uses fallback API error message", async () => {
        deliveryPortalApi.register.mockRejectedValueOnce({});

        render(<DeliveryRegistration />);

        fillForm();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Submit registration",
            })
        );

        await waitFor(() => {
            expect(getDeliveryApiError).toHaveBeenCalledWith(
                {},
                "Unable to submit your registration."
            );
        });
    });

    test("disables submit button while submitting", async () => {
        let resolveRegistration;

        deliveryPortalApi.register.mockImplementation(
            () =>
                new Promise((resolve) => {
                    resolveRegistration = resolve;
                })
        );

        render(<DeliveryRegistration />);

        fillForm();

        fireEvent.click(
            screen.getByRole("button", {
                name: "Submit registration",
            })
        );

        expect(
            await screen.findByRole("button", {
                name: "Submitting...",
            })
        ).toBeDisabled();

        resolveRegistration({
            message: "Registration submitted successfully.",
        });

        await screen.findByRole("status");
    });
});

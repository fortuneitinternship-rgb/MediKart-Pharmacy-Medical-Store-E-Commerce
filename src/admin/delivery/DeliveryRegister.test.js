
import React from "react";
import {
    render,
    screen,
    fireEvent,
    waitFor,
    cleanup,
} from "@testing-library/react";

import "@testing-library/jest-dom";

import DeliveryRegister from "./DeliveryRegister";

import { deliveryApi } from "../services/deliveryApi";

// Mock delivery API
jest.mock("../services/deliveryApi", () => ({
    deliveryApi: {
        getRegistrations: jest.fn(),
        approveRegistration: jest.fn(),
        rejectRegistration: jest.fn(),
        blockAgent: jest.fn(),
        removeRegistration: jest.fn(),
    },
}));

// Mock error handler
jest.mock("../../services/api", () => ({
    getApiErrorMessage: (error, fallback) =>
        error?.message || fallback,
}));

// Mock contact masking utilities
jest.mock("../../utils/maskContactDetails", () => ({
    maskEmail: () => "d***@example.test",
    maskPhone: () => "******0000",
}));

// Dummy registration data
const mockRegistration = {
    id: 101,
    name: "Demo Agent",
    email: "agent@example.test",
    phone: "0000000000",
    profile_photo: null,
    delivery_number: 101,
    availability_status: "Offline",
    status: "Pending",
    address: "Test Address",
    aadhaar_number: "",
    driving_license_number: "",
    driving_license_expiry: "",
    vehicle_number: "",
    vehicle_type: "",
};

const renderComponent = () => {
    return render(<DeliveryRegister />);
};

describe("DeliveryRegister Component", () => {
    beforeEach(() => {
        jest.clearAllMocks();

        deliveryApi.getRegistrations.mockResolvedValue([
            mockRegistration,
        ]);

        deliveryApi.approveRegistration.mockResolvedValue({});
        deliveryApi.rejectRegistration.mockResolvedValue({});
        deliveryApi.blockAgent.mockResolvedValue({});
        deliveryApi.removeRegistration.mockResolvedValue({});
    });

    afterEach(() => {
        cleanup();
        jest.restoreAllMocks();
    });

    // 1. Component rendering
    test("renders Delivery Register heading", async () => {
        renderComponent();

        expect(
            screen.getByRole("heading", {
                name: /delivery register/i,
            })
        ).toBeInTheDocument();
    });

    // 2. Description
    test("displays registration description", () => {
        renderComponent();

        expect(
            screen.getByText(/review delivery person applications/i)
        ).toBeInTheDocument();
    });

    // 3. Loading state
    test("displays loading message initially", () => {
        deliveryApi.getRegistrations.mockReturnValue(
            new Promise(() => { })
        );

        renderComponent();

        expect(
            screen.getByText(/loading registrations/i)
        ).toBeInTheDocument();
    });

    // 4. Load registration records
    test("loads registration records successfully", async () => {
        renderComponent();

        expect(
            await screen.findByText("Demo Agent")
        ).toBeInTheDocument();

        expect(deliveryApi.getRegistrations).toHaveBeenCalled();
    });

    // 5. Empty registration list
    test("displays empty message when no records exist", async () => {
        deliveryApi.getRegistrations.mockResolvedValue([]);

        renderComponent();

        expect(
            await screen.findByText(/no registration requests found/i)
        ).toBeInTheDocument();
    });

    // 6. API loading error
    test("displays API error message", async () => {
        deliveryApi.getRegistrations.mockRejectedValue(
            new Error("Unable to load records")
        );

        renderComponent();

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent("Unable to load records");
    });

    // 7. Search field
    test("allows searching registration records", async () => {
        renderComponent();

        await screen.findByText("Demo Agent");

        const searchInput = screen.getByRole("searchbox", {
            name: /search delivery registrations/i,
        });

        fireEvent.change(searchInput, {
            target: { value: "Demo" },
        });

        await waitFor(() => {
            expect(deliveryApi.getRegistrations).toHaveBeenLastCalledWith(
                "Pending",
                "Demo"
            );
        });
    });

    // 8. Status filter
    test("allows filtering registration status", async () => {
        renderComponent();

        await screen.findByText("Demo Agent");

        fireEvent.change(
            screen.getByRole("combobox", {
                name: /filter registrations/i,
            }),
            {
                target: { value: "Approved" },
            }
        );

        await waitFor(() => {
            expect(deliveryApi.getRegistrations).toHaveBeenLastCalledWith(
                "Approved",
                ""
            );
        });
    });

    // 9. Refresh button
    test("refreshes registration records", async () => {
        renderComponent();

        await screen.findByText("Demo Agent");

        const previousCalls =
            deliveryApi.getRegistrations.mock.calls.length;

        fireEvent.click(
            screen.getByRole("button", { name: /refresh/i })
        );

        await waitFor(() => {
            expect(
                deliveryApi.getRegistrations.mock.calls.length
            ).toBeGreaterThan(previousCalls);
        });
    });

    // 10. Show QR code
    test("opens registration QR code modal", () => {
        renderComponent();

        fireEvent.click(
            screen.getByRole("button", {
                name: /show registration qr code/i,
            })
        );

        expect(
            screen.getByRole("dialog", {
                name: /delivery person registration/i,
            })
        ).toBeInTheDocument();

        expect(
            screen.getByRole("img", {
                name: /delivery registration qr code/i,
            })
        ).toBeInTheDocument();
    });

    // 11. Close QR modal
    test("closes QR code modal", () => {
        renderComponent();

        fireEvent.click(
            screen.getByRole("button", {
                name: /show registration qr code/i,
            })
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: /close qr code/i,
            })
        );

        expect(
            screen.queryByRole("dialog", {
                name: /delivery person registration/i,
            })
        ).not.toBeInTheDocument();
    });

    // 12. Open registration form
    test("opens registration form iframe", () => {
        renderComponent();

        fireEvent.click(
            screen.getByRole("button", {
                name: /show registration qr code/i,
            })
        );

        fireEvent.click(
            screen.getByRole("link", {
                name: /open registration form/i,
            })
        );

        expect(
            screen.getByTitle("Delivery person registration form")
        ).toBeInTheDocument();
    });

    // 13. View registration details
    test("opens registration details", async () => {
        renderComponent();

        await screen.findByText("Demo Agent");

        fireEvent.click(
            screen.getByRole("button", { name: "View" })
        );

        expect(
            screen.getByRole("dialog", {
                name: /registration request/i,
            })
        ).toBeInTheDocument();

        expect(screen.getByText("Test Address")).toBeInTheDocument();
    });

    // 14. Close details modal
    test("closes registration details modal", async () => {
        renderComponent();

        await screen.findByText("Demo Agent");

        fireEvent.click(
            screen.getByRole("button", { name: "View" })
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: /close registration details/i,
            })
        );

        expect(
            screen.queryByRole("dialog", {
                name: /registration request/i,
            })
        ).not.toBeInTheDocument();
    });

    // 15. Approve registration
    test("approves pending registration", async () => {
        renderComponent();

        await screen.findByText("Demo Agent");

        fireEvent.click(
            screen.getByRole("button", { name: "Approve" })
        );

        await waitFor(() => {
            expect(
                deliveryApi.approveRegistration
            ).toHaveBeenCalledWith(101);
        });

        expect(
            await screen.findByRole("status")
        ).toHaveTextContent(
            "Demo Agent has been approved successfully."
        );
    });

    // 16. Reject registration
    test("rejects pending registration", async () => {
        renderComponent();

        await screen.findByText("Demo Agent");

        fireEvent.click(
            screen.getByRole("button", { name: "Reject" })
        );

        await waitFor(() => {
            expect(
                deliveryApi.rejectRegistration
            ).toHaveBeenCalledWith(101);
        });

        expect(
            await screen.findByRole("status")
        ).toHaveTextContent(
            "Demo Agent's registration has been rejected."
        );
    });

    // 17. Block confirmation
    test("opens block confirmation dialog", async () => {
        deliveryApi.getRegistrations.mockResolvedValue([
            {
                ...mockRegistration,
                status: "Approved",
            },
        ]);

        renderComponent();

        await screen.findByText("Demo Agent");

        fireEvent.click(
            screen.getByRole("button", { name: "Block" })
        );

        expect(
            screen.getByRole("alertdialog")
        ).toBeInTheDocument();

        expect(
            screen.getByText(/are you sure you want to block/i)
        ).toBeInTheDocument();
    });

    // 18. Cancel block action
    test("cancels block confirmation", async () => {
        deliveryApi.getRegistrations.mockResolvedValue([
            {
                ...mockRegistration,
                status: "Approved",
            },
        ]);

        renderComponent();

        await screen.findByText("Demo Agent");

        fireEvent.click(
            screen.getByRole("button", { name: "Block" })
        );

        fireEvent.click(
            screen.getByRole("button", { name: "Cancel" })
        );

        expect(
            screen.queryByRole("alertdialog")
        ).not.toBeInTheDocument();

        expect(deliveryApi.blockAgent).not.toHaveBeenCalled();
    });

    // 19. Confirm block
    test("blocks registration after confirmation", async () => {
        deliveryApi.getRegistrations.mockResolvedValue([
            {
                ...mockRegistration,
                status: "Approved",
            },
        ]);

        renderComponent();

        await screen.findByText("Demo Agent");

        fireEvent.click(
            screen.getByRole("button", { name: "Block" })
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: /yes, confirm/i,
            })
        );

        await waitFor(() => {
            expect(deliveryApi.blockAgent).toHaveBeenCalledWith(101);
        });

        expect(
            await screen.findByRole("status")
        ).toHaveTextContent(/delivery account has been blocked/i);
    });

    // 20. Unblock registration
    test("unblocks a blocked registration", async () => {
        deliveryApi.getRegistrations.mockResolvedValue([
            {
                ...mockRegistration,
                status: "Blocked",
            },
        ]);

        renderComponent();

        await screen.findByText("Demo Agent");

        fireEvent.click(
            screen.getByRole("button", { name: "Unblock" })
        );

        expect(
            screen.getByRole("alertdialog")
        ).toBeInTheDocument();

        fireEvent.click(
            screen.getByRole("button", {
                name: /yes, confirm/i,
            })
        );

        await waitFor(() => {
            expect(
                deliveryApi.approveRegistration
            ).toHaveBeenCalledWith(101);
        });
    });

    // 21. Remove registration
    test("removes registration after confirmation", async () => {
        renderComponent();

        await screen.findByText("Demo Agent");

        fireEvent.click(
            screen.getByRole("button", { name: "Remove" })
        );

        expect(
            screen.getByRole("alertdialog")
        ).toBeInTheDocument();

        fireEvent.click(
            screen.getByRole("button", {
                name: /yes, confirm/i,
            })
        );

        await waitFor(() => {
            expect(
                deliveryApi.removeRegistration
            ).toHaveBeenCalledWith(101);
        });

        expect(
            await screen.findByRole("status")
        ).toHaveTextContent(/registration has been removed/i);
    });

    // 22. Error during approval
    test("displays error when approval fails", async () => {
        deliveryApi.approveRegistration.mockRejectedValue(
            new Error("Approval failed")
        );

        renderComponent();

        await screen.findByText("Demo Agent");

        fireEvent.click(
            screen.getByRole("button", { name: "Approve" })
        );

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent("Approval failed");
    });

    // 23. Error during blocking
    test("displays error when blocking fails", async () => {
        deliveryApi.getRegistrations.mockResolvedValue([
            {
                ...mockRegistration,
                status: "Approved",
            },
        ]);

        deliveryApi.blockAgent.mockRejectedValue(
            new Error("Block operation failed")
        );

        renderComponent();

        await screen.findByText("Demo Agent");

        fireEvent.click(
            screen.getByRole("button", { name: "Block" })
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: /yes, confirm/i,
            })
        );

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent("Block operation failed");
    });
});

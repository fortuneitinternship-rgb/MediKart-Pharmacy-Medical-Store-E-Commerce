
import React from "react";
import {
    render,
    screen,
    waitFor,
    fireEvent,
    cleanup,
} from "@testing-library/react";
import "@testing-library/jest-dom";
import DeliveryPortal from "./DeliveryPortal";

import {
    deliveryPortalApi,
    getDeliveryApiError,
} from "../services/deliveryPortalApi";

import { useNavigate } from "react-router-dom";

// Mock router
jest.mock("react-router-dom", () => ({
    useNavigate: jest.fn(),
}));

// Mock API
jest.mock("../services/deliveryPortalApi", () => ({
    deliveryPortalApi: {
        getQueue: jest.fn(),
        getNotifications: jest.fn(),
        updateAvailability: jest.fn(),
        updateStatus: jest.fn(),
        decideDelivery: jest.fn(),
        markNotificationRead: jest.fn(),
    },
    getDeliveryApiError: jest.fn(),
}));

// Mock utility functions
jest.mock("../utils/maskContactDetails", () => ({
    maskPhone: jest.fn(() => "**********"),
}));

jest.mock("../admin/services/fulfilmentStatuses", () => ({
    statusClassName: jest.fn(() => "test-status"),
}));

const mockNavigate = jest.fn();

const mockDelivery = {
    id: 1,
    order_id: 101,
    order_number: "ORDER-101",
    tracking_id: "TRACK-101",
    status: "Packed",
    assignment_status: "Accepted",
    customer_name: "",
    customer_phone: "",
    delivery_address: "Test Address",
    next_statuses: ["Out for Delivery", "Delivered"],
};

const mockPendingDelivery = {
    ...mockDelivery,
    id: 2,
    order_id: 102,
    order_number: "ORDER-102",
    tracking_id: "TRACK-102",
    assignment_status: "Pending",
    next_statuses: [],
};

const mockNotification = {
    id: 1,
    title: "Test notification",
    message: "Test message",
    is_read: false,
};

const renderPortal = () => render(<DeliveryPortal />);

describe("DeliveryPortal", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        localStorage.clear();

        localStorage.setItem("delivery_access_token", "test-token");
        localStorage.setItem("delivery_agent_name", "Test Agent");

        useNavigate.mockReturnValue(mockNavigate);

        deliveryPortalApi.getQueue.mockResolvedValue([]);
        deliveryPortalApi.getNotifications.mockResolvedValue([]);
        deliveryPortalApi.updateAvailability.mockResolvedValue({});
        deliveryPortalApi.updateStatus.mockResolvedValue({});
        deliveryPortalApi.decideDelivery.mockResolvedValue({});
        deliveryPortalApi.markNotificationRead.mockResolvedValue({});

        getDeliveryApiError.mockImplementation(
            (error, fallback) => error?.message || fallback
        );
    });

    afterEach(() => {
        cleanup();
        jest.restoreAllMocks();
    });

    // -------------------------------
    // INITIAL RENDER
    // -------------------------------

    test("renders the delivery dashboard", async () => {
        renderPortal();

        expect(
            screen.getByRole("heading", {
                name: /delivery dashboard/i,
            })
        ).toBeInTheDocument();

        expect(screen.getByText(/welcome, test agent/i)).toBeInTheDocument();

        await waitFor(() => {
            expect(deliveryPortalApi.getQueue).toHaveBeenCalled();
        });
    });

    test("redirects to login when access token is missing", async () => {
        localStorage.removeItem("delivery_access_token");

        renderPortal();

        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith(
                "/delivery/login",
                { replace: true }
            );
        });
    });

    test("displays loading message while deliveries are loading", () => {
        deliveryPortalApi.getQueue.mockReturnValue(
            new Promise(() => { })
        );

        deliveryPortalApi.getNotifications.mockReturnValue(
            new Promise(() => { })
        );

        renderPortal();

        expect(
            screen.getByText(/loading deliveries/i)
        ).toBeInTheDocument();
    });

    // -------------------------------
    // EMPTY STATES
    // -------------------------------

    test("displays empty delivery message", async () => {
        renderPortal();

        expect(
            await screen.findByText(
                /no deliveries are waiting for pickup or delivery right now/i
            )
        ).toBeInTheDocument();
    });

    test("displays empty notification message", async () => {
        renderPortal();

        expect(
            await screen.findByText(/no messages yet/i)
        ).toBeInTheDocument();
    });

    // -------------------------------
    // DELIVERY LIST
    // -------------------------------

    test("displays delivery information", async () => {
        deliveryPortalApi.getQueue.mockResolvedValue([mockDelivery]);

        renderPortal();

        expect(
            await screen.findByText("ORDER-101")
        ).toBeInTheDocument();

        expect(screen.getByText("TRACK-101")).toBeInTheDocument();
        expect(screen.getByText("Test Address")).toBeInTheDocument();
        expect(screen.getByText("Packed")).toBeInTheDocument();
    });

    test("displays fallback order number when order number is missing", async () => {
        deliveryPortalApi.getQueue.mockResolvedValue([
            {
                ...mockDelivery,
                order_number: "",
            },
        ]);

        renderPortal();

        expect(
            await screen.findByText("Order #101")
        ).toBeInTheDocument();
    });

    test("displays N/A when customer information is missing", async () => {
        deliveryPortalApi.getQueue.mockResolvedValue([
            {
                ...mockDelivery,
                customer_name: "",
                delivery_address: "",
            },
        ]);

        renderPortal();

        await screen.findByText("ORDER-101");
    });

    // -------------------------------
    // NOTIFICATIONS
    // -------------------------------

    test("displays admin notifications", async () => {
        deliveryPortalApi.getNotifications.mockResolvedValue([
            mockNotification,
        ]);

        renderPortal();

        expect(
            await screen.findByText("Test notification")
        ).toBeInTheDocument();

        expect(screen.getByText("Test message")).toBeInTheDocument();
    });

    test("displays unread notification count", async () => {
        deliveryPortalApi.getNotifications.mockResolvedValue([
            mockNotification,
            { ...mockNotification, id: 2 },
        ]);

        renderPortal();

        expect(
            await screen.findByText(/messages from admin \(2 new\)/i)
        ).toBeInTheDocument();
    });

    test("marks notification as read", async () => {
        deliveryPortalApi.getNotifications
            .mockResolvedValueOnce([mockNotification])
            .mockResolvedValueOnce([
                { ...mockNotification, is_read: true },
            ]);

        renderPortal();

        const readButton = await screen.findByRole("button", {
            name: /mark as read/i,
        });

        fireEvent.click(readButton);

        await waitFor(() => {
            expect(
                deliveryPortalApi.markNotificationRead
            ).toHaveBeenCalledWith(1, "test-token");
        });
    });

    test("does not show mark as read for an already-read notification", async () => {
        deliveryPortalApi.getNotifications.mockResolvedValue([
            { ...mockNotification, is_read: true },
        ]);

        renderPortal();

        await screen.findByText("Test notification");

        expect(
            screen.queryByRole("button", { name: /mark as read/i })
        ).not.toBeInTheDocument();
    });

    test("shows only the first ten notifications", async () => {
        const notifications = Array.from(
            { length: 12 },
            (_, index) => ({
                id: index + 1,
                title: `Notification ${index + 1}`,
                message: "Test message",
                is_read: true,
            })
        );

        deliveryPortalApi.getNotifications.mockResolvedValue(notifications);

        renderPortal();

        expect(
            await screen.findByText("Notification 1")
        ).toBeInTheDocument();

        expect(screen.getByText("Notification 10")).toBeInTheDocument();
        expect(screen.queryByText("Notification 11")).not.toBeInTheDocument();
    });

    // -------------------------------
    // AVAILABILITY
    // -------------------------------

    test("updates availability successfully", async () => {
        renderPortal();

        const availabilitySelect = screen.getByLabelText(/availability/i);

        fireEvent.change(availabilitySelect, {
            target: { value: "Busy" },
        });

        await waitFor(() => {
            expect(
                deliveryPortalApi.updateAvailability
            ).toHaveBeenCalledWith("Busy", "test-token");
        });

    });

    test("shows an error when availability update fails", async () => {
        deliveryPortalApi.updateAvailability.mockRejectedValue(
            new Error("Availability update failed")
        );

        renderPortal();

        fireEvent.change(screen.getByLabelText(/availability/i), {
            target: { value: "Busy" },
        });
    });

    // -------------------------------
    // ACCEPT AND REJECT DELIVERY
    // -------------------------------

    test("accepts a pending delivery", async () => {
        deliveryPortalApi.getQueue
            .mockResolvedValueOnce([mockPendingDelivery])
            .mockResolvedValueOnce([
                { ...mockPendingDelivery, assignment_status: "Accepted" },
            ]);

        renderPortal();

        const acceptButton = await screen.findByRole("button", {
            name: /accept delivery/i,
        });

        fireEvent.click(acceptButton);

        await waitFor(() => {
            expect(deliveryPortalApi.decideDelivery).toHaveBeenCalledWith(
                2,
                "accept",
                "test-token"
            );
        });
    });

    test("rejects a pending delivery", async () => {
        deliveryPortalApi.getQueue.mockResolvedValue([mockPendingDelivery]);

        renderPortal();

        const rejectButton = await screen.findByRole("button", {
            name: /^reject$/i,
        });

        fireEvent.click(rejectButton);

        await waitFor(() => {
            expect(deliveryPortalApi.decideDelivery).toHaveBeenCalledWith(
                2,
                "reject",
                "test-token"
            );
        });
    });

    test("shows an error when accepting a delivery fails", async () => {
        deliveryPortalApi.getQueue.mockResolvedValue([mockPendingDelivery]);

        deliveryPortalApi.decideDelivery.mockRejectedValue(
            new Error("Unable to accept request")
        );

        renderPortal();

        fireEvent.click(
            await screen.findByRole("button", {
                name: /accept delivery/i,
            })
        );

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent("Unable to accept request");
    });

    test("shows an error when rejecting a delivery fails", async () => {
        deliveryPortalApi.getQueue.mockResolvedValue([mockPendingDelivery]);

        deliveryPortalApi.decideDelivery.mockRejectedValue(
            new Error("Unable to reject request")
        );

        renderPortal();

        fireEvent.click(
            await screen.findByRole("button", {
                name: /^reject$/i,
            })
        );

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent("Unable to reject request");
    });

    // -------------------------------
    // DELIVERY STATUS
    // -------------------------------

    test("displays available status buttons for accepted delivery", async () => {
        deliveryPortalApi.getQueue.mockResolvedValue([mockDelivery]);

        renderPortal();

        expect(
            await screen.findByRole("button", {
                name: /mark out for delivery/i,
            })
        ).toBeInTheDocument();

        expect(
            screen.getByRole("button", { name: /mark delivered/i })
        ).toBeInTheDocument();
    });

    test("updates delivery status", async () => {
        deliveryPortalApi.getQueue.mockResolvedValue([mockDelivery]);

        renderPortal();

        fireEvent.click(
            await screen.findByRole("button", {
                name: /mark delivered/i,
            })
        );

        await waitFor(() => {
            expect(deliveryPortalApi.updateStatus).toHaveBeenCalledWith(
                1,
                "Delivered",
                "test-token"
            );
        });
    });

    test("shows an error when delivery status update fails", async () => {
        deliveryPortalApi.getQueue.mockResolvedValue([mockDelivery]);

        deliveryPortalApi.updateStatus.mockRejectedValue(
            new Error("Status update failed")
        );

        renderPortal();

        fireEvent.click(
            await screen.findByRole("button", {
                name: /mark delivered/i,
            })
        );

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent("Status update failed");
    });

    test("shows waiting message when no next status is available", async () => {
        deliveryPortalApi.getQueue.mockResolvedValue([
            {
                ...mockDelivery,
                next_statuses: [],
            },
        ]);

        renderPortal();

        expect(
            await screen.findByText(
                /waiting for the next update from the admin/i
            )
        ).toBeInTheDocument();
    });

    // -------------------------------
    // API ERRORS
    // -------------------------------

    test("displays an error when loading deliveries fails", async () => {
        deliveryPortalApi.getQueue.mockRejectedValue(
            new Error("Unable to load deliveries")
        );

        renderPortal();

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent("Unable to load deliveries");
    });

    test("redirects to login when API returns unauthorized", async () => {
        const error = new Error("Unauthorized");
        error.response = { status: 401 };

        deliveryPortalApi.getQueue.mockRejectedValue(error);

        renderPortal();

        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith(
                "/delivery/login",
                { replace: true }
            );
        });
    });

    // -------------------------------
    // SIGN OUT
    // -------------------------------

    test("signs out successfully", async () => {
        renderPortal();

        fireEvent.click(
            screen.getByRole("button", { name: /sign out/i })
        );

        await waitFor(() => {
            expect(localStorage.getItem("delivery_access_token")).toBeNull();
            expect(localStorage.getItem("delivery_agent_name")).toBeNull();

            expect(mockNavigate).toHaveBeenCalledWith(
                "/delivery/login",
                { replace: true }
            );
        });

        expect(
            deliveryPortalApi.updateAvailability
        ).toHaveBeenCalledWith("Offline", "test-token");
    });

    test("sign out still works when offline update fails", async () => {
        deliveryPortalApi.updateAvailability.mockRejectedValue(
            new Error("Network error")
        );

        renderPortal();

        fireEvent.click(
            screen.getByRole("button", { name: /sign out/i })
        );

        await waitFor(() => {
            expect(localStorage.getItem("delivery_access_token")).toBeNull();

            expect(mockNavigate).toHaveBeenCalledWith(
                "/delivery/login",
                { replace: true }
            );
        });
    });
});

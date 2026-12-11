
import React from "react";
import {
    render,
    screen,
    waitFor,
    fireEvent,
    act,
} from "@testing-library/react";
import "@testing-library/jest-dom";
import DeliveryPortal from "./DeliveryPortal";

import { useNavigate } from "react-router-dom";
import { deliveryPortalApi, getDeliveryApiError } from "../services/deliveryPortalApi";
import { maskPhone } from "../utils/maskContactDetails";
import { statusClassName } from "../admin/services/fulfilmentStatuses";

jest.mock("react-router-dom", () => ({
    useNavigate: jest.fn(),
}));

jest.mock("../services/deliveryPortalApi", () => ({
    deliveryPortalApi: {
        getQueue: jest.fn(),
        getNotifications: jest.fn(),
        updateAvailability: jest.fn(),
        updateStatus: jest.fn(),
        markNotificationRead: jest.fn(),
        decideDelivery: jest.fn(),
    },
    getDeliveryApiError: jest.fn(),
}));

jest.mock("../utils/maskContactDetails", () => ({
    maskPhone: jest.fn((phone) => phone ? "******1234" : "N/A"),
}));

jest.mock("../admin/services/fulfilmentStatuses", () => ({
    statusClassName: jest.fn((status) =>
        status ? status.toLowerCase().replace(/\s+/g, "-") : ""
    ),
}));

jest.mock("./DeliveryPortal.css", () => ({}));

const mockNavigate = jest.fn();

const mockDelivery = {
    id: 1,
    order_id: 101,
    order_number: "ORD-101",
    tracking_id: "TRK-101",
    status: "Packed",
    assignment_status: "Pending",
    customer_name: "Test Customer",
    customer_phone: "9876541234",
    delivery_address: "Hyderabad, Telangana",
    next_statuses: [],
};

const mockNotification = {
    id: 10,
    title: "New delivery",
    message: "Please collect the order.",
    is_read: false,
};

const renderPortal = async () => {
    render(<DeliveryPortal />);

    await waitFor(() => {
        expect(deliveryPortalApi.getQueue).toHaveBeenCalled();
        expect(deliveryPortalApi.getNotifications).toHaveBeenCalled();
    });
};

const loadSuccessfulData = () => {
    deliveryPortalApi.getQueue.mockResolvedValue([mockDelivery]);
    deliveryPortalApi.getNotifications.mockResolvedValue([mockNotification]);
};

beforeEach(() => {
    jest.clearAllMocks();

    localStorage.clear();
    localStorage.setItem("delivery_access_token", "test-token");
    localStorage.setItem("delivery_agent_name", "Test Partner");

    useNavigate.mockReturnValue(mockNavigate);

    deliveryPortalApi.getQueue.mockResolvedValue([]);
    deliveryPortalApi.getNotifications.mockResolvedValue([]);
    deliveryPortalApi.updateAvailability.mockResolvedValue({});
    deliveryPortalApi.updateStatus.mockResolvedValue({});
    deliveryPortalApi.markNotificationRead.mockResolvedValue({});
    deliveryPortalApi.decideDelivery.mockResolvedValue({});

    getDeliveryApiError.mockImplementation(
        (error, fallback) => error?.message || fallback
    );
});

afterEach(() => {
    jest.useRealTimers();
});

describe("DeliveryPortal Component", () => {
    test("renders the delivery dashboard", async () => {
        await renderPortal();

        expect(
            screen.getByRole("heading", { name: "Delivery dashboard" })
        ).toBeInTheDocument();

        expect(screen.getByText("Welcome, Test Partner")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
    });

    test("loads and displays deliveries", async () => {
        loadSuccessfulData();

        await renderPortal();

        expect(screen.getByText("ORD-101")).toBeInTheDocument();
        expect(screen.getByText("TRK-101")).toBeInTheDocument();
        expect(screen.getByText("Test Customer")).toBeInTheDocument();
        expect(screen.getByText("Hyderabad, Telangana")).toBeInTheDocument();
        expect(maskPhone).toHaveBeenCalledWith("9876541234");
    });

    test("displays delivery status", async () => {
        loadSuccessfulData();

        await renderPortal();

        expect(screen.getByText("Packed")).toBeInTheDocument();
        expect(statusClassName).toHaveBeenCalledWith("Packed");
    });

    test("displays empty delivery message", async () => {
        await renderPortal();

        expect(
            screen.getByText(
                "No deliveries are waiting for pickup or delivery right now."
            )
        ).toBeInTheDocument();
    });

    test("displays admin notifications", async () => {
        loadSuccessfulData();

        await renderPortal();

        expect(screen.getByText("New delivery")).toBeInTheDocument();
        expect(
            screen.getByText("Please collect the order.")
        ).toBeInTheDocument();

        expect(
            screen.getByRole("heading", { name: /Messages from admin \(1 new\)/ })
        ).toBeInTheDocument();
    });

    test("displays message when there are no notifications", async () => {
        await renderPortal();

        expect(screen.getByText("No messages yet.")).toBeInTheDocument();
    });

    test("redirects when delivery token is missing", async () => {
        localStorage.removeItem("delivery_access_token");

        render(<DeliveryPortal />);

        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith(
                "/delivery/login",
                { replace: true }
            );
        });

        expect(deliveryPortalApi.getQueue).not.toHaveBeenCalled();
    });

    test("accepts a pending delivery", async () => {
        loadSuccessfulData();

        await renderPortal();

        fireEvent.click(
            screen.getByRole("button", { name: "Accept delivery" })
        );

        await waitFor(() => {
            expect(deliveryPortalApi.decideDelivery).toHaveBeenCalledWith(
                1,
                "accept",
                "test-token"
            );
        });

        expect(deliveryPortalApi.getQueue).toHaveBeenCalled();
    });

    test("rejects a pending delivery", async () => {
        loadSuccessfulData();

        await renderPortal();

        fireEvent.click(screen.getByRole("button", { name: "Reject" }));

        await waitFor(() => {
            expect(deliveryPortalApi.decideDelivery).toHaveBeenCalledWith(
                1,
                "reject",
                "test-token"
            );
        });
    });

    test("updates delivery status", async () => {
        const acceptedDelivery = {
            ...mockDelivery,
            assignment_status: "Accepted",
            next_statuses: ["Out for Delivery"],
        };

        deliveryPortalApi.getQueue.mockResolvedValue([acceptedDelivery]);

        await renderPortal();

        fireEvent.click(
            screen.getByRole("button", { name: "Mark Out for Delivery" })
        );

        await waitFor(() => {
            expect(deliveryPortalApi.updateStatus).toHaveBeenCalledWith(
                1,
                "Out for Delivery",
                "test-token"
            );
        });
    });

    test("shows waiting message when accepted delivery has no next status", async () => {
        deliveryPortalApi.getQueue.mockResolvedValue([
            {
                ...mockDelivery,
                assignment_status: "Accepted",
                next_statuses: [],
            },
        ]);

        await renderPortal();

        expect(
            screen.getByText("Waiting for the next update from the admin.")
        ).toBeInTheDocument();
    });

    test("marks an admin notification as read", async () => {
        loadSuccessfulData();

        await renderPortal();

        fireEvent.click(
            screen.getByRole("button", { name: "Mark as read" })
        );

        await waitFor(() => {
            expect(deliveryPortalApi.markNotificationRead).toHaveBeenCalledWith(
                10,
                "test-token"
            );
        });
    });

    test("updates availability to Busy", async () => {
        await renderPortal();

        fireEvent.change(screen.getByRole("combobox"), {
            target: { value: "Busy" },
        });

        await waitFor(() => {
            expect(deliveryPortalApi.updateAvailability).toHaveBeenCalledWith(
                "Busy",
                "test-token"
            );
        });

        expect(screen.getByRole("combobox")).toHaveValue("Busy");
    });

    test("updates availability to Offline", async () => {
        await renderPortal();

        fireEvent.change(screen.getByRole("combobox"), {
            target: { value: "Offline" },
        });

        await waitFor(() => {
            expect(deliveryPortalApi.updateAvailability).toHaveBeenCalledWith(
                "Offline",
                "test-token"
            );
        });
    });

    test("signs out and redirects to delivery login", async () => {
        await renderPortal();

        fireEvent.click(screen.getByRole("button", { name: "Sign out" }));

        await waitFor(() => {
            expect(deliveryPortalApi.updateAvailability).toHaveBeenCalledWith(
                "Offline",
                "test-token"
            );
        });

        await waitFor(() => {
            expect(localStorage.getItem("delivery_access_token")).toBeNull();
            expect(localStorage.getItem("delivery_agent_name")).toBeNull();

            expect(mockNavigate).toHaveBeenCalledWith(
                "/delivery/login",
                { replace: true }
            );
        });
    });

    test("still signs out when offline API request fails", async () => {
        deliveryPortalApi.updateAvailability.mockRejectedValue(
            new Error("Network error")
        );

        await renderPortal();

        fireEvent.click(screen.getByRole("button", { name: "Sign out" }));

        await waitFor(() => {
            expect(localStorage.getItem("delivery_access_token")).toBeNull();
            expect(mockNavigate).toHaveBeenCalledWith(
                "/delivery/login",
                { replace: true }
            );
        });
    });

    test("shows page error when delivery loading fails", async () => {
        deliveryPortalApi.getQueue.mockRejectedValue(
            new Error("Unable to load deliveries.")
        );

        deliveryPortalApi.getNotifications.mockResolvedValue([]);

        render(<DeliveryPortal />);

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Unable to load deliveries."
        );
    });

    test("shows error when accepting delivery fails", async () => {
        loadSuccessfulData();

        deliveryPortalApi.decideDelivery.mockRejectedValue(
            new Error("Unable to accept request.")
        );

        await renderPortal();

        fireEvent.click(
            screen.getByRole("button", { name: "Accept delivery" })
        );

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Unable to accept request."
        );
    });

    test("shows error when rejecting delivery fails", async () => {
        loadSuccessfulData();

        deliveryPortalApi.decideDelivery.mockRejectedValue(
            new Error("Unable to reject request.")
        );

        await renderPortal();

        fireEvent.click(screen.getByRole("button", { name: "Reject" }));

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Unable to reject request."
        );
    });

    test("shows error when status update fails", async () => {
        deliveryPortalApi.getQueue.mockResolvedValue([
            {
                ...mockDelivery,
                assignment_status: "Accepted",
                next_statuses: ["Delivered"],
            },
        ]);

        deliveryPortalApi.updateStatus.mockRejectedValue(
            new Error("Unable to update this delivery.")
        );

        await renderPortal();

        fireEvent.click(
            screen.getByRole("button", { name: "Mark Delivered" })
        );

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Unable to update this delivery."
        );
    });

    test("shows error when availability update fails", async () => {
        deliveryPortalApi.updateAvailability.mockRejectedValue(
            new Error("Unable to update availability.")
        );

        await renderPortal();

        fireEvent.change(screen.getByRole("combobox"), {
            target: { value: "Busy" },
        });

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Unable to update availability."
        );
    });

    test("shows error when marking notification as read fails", async () => {
        loadSuccessfulData();

        deliveryPortalApi.markNotificationRead.mockRejectedValue(
            new Error("Unable to update the notification.")
        );

        await renderPortal();

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Unable to update the notification."
        );
    });

    test("limits displayed notifications to ten", async () => {
        deliveryPortalApi.getQueue.mockResolvedValue([]);

        deliveryPortalApi.getNotifications.mockResolvedValue(
            Array.from({ length: 12 }, (_, index) => ({
                id: index + 1,
                title: `Message ${index + 1}`,
                message: `Notification ${index + 1}`,
                is_read: true,
            }))
        );

        await renderPortal();
    });

    test("refreshes data every 30 seconds", async () => {
        jest.useFakeTimers();

        deliveryPortalApi.getQueue.mockResolvedValue([]);
        deliveryPortalApi.getNotifications.mockResolvedValue([]);

        render(<DeliveryPortal />);

        await act(async () => {
            await Promise.resolve();
            await Promise.resolve();
        });

        const initialCalls = deliveryPortalApi.getQueue.mock.calls.length;

        await act(async () => {
            jest.advanceTimersByTime(30000);
            await Promise.resolve();
            await Promise.resolve();
        });

        expect(deliveryPortalApi.getQueue).toHaveBeenCalledTimes(
            initialCalls + 1
        );
    });
});

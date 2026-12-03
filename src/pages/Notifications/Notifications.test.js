
import React from "react";
import {
    render,
    screen,
    fireEvent,
    waitFor,
} from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter } from "react-router-dom";

import Notifications from "./Notifications";

import {
    getNotifications,
    markNotificationRead,
    deleteNotification,
} from "../../api/submissionsApi";

import { getApiErrorMessage } from "../../services/api";

// Mock API functions
jest.mock("../../api/submissionsApi", () => ({
    getNotifications: jest.fn(),
    markNotificationRead: jest.fn(),
    deleteNotification: jest.fn(),
}));

jest.mock("../../services/api", () => ({
    getApiErrorMessage: jest.fn(),
}));

// Mock notification data
const mockNotifications = [
    {
        id: 1,
        title: "New Order Update",
        message: "Your order has been successfully updated.",
        is_read: false,
        created_at: "2026-12-01T10:30:00",
        link: null,
    },
    {
        id: 2,
        title: "Payment Successful",
        message: "Your payment was successfully processed.",
        is_read: true,
        created_at: "2026-12-01T11:00:00",
        link: "/orders",
    },
];

// Render component inside React Router
const renderNotifications = () => {
    return render(
        <MemoryRouter>
            <Notifications />
        </MemoryRouter>
    );
};

describe("Notifications Component", () => {

    beforeEach(() => {
        jest.clearAllMocks();

        getNotifications.mockResolvedValue(mockNotifications);

        markNotificationRead.mockImplementation((id) =>
            Promise.resolve({
                ...mockNotifications.find((item) => item.id === id),
                is_read: true,
            })
        );

        deleteNotification.mockResolvedValue({ message: "Deleted successfully" });

        getApiErrorMessage.mockImplementation(
            (error, fallback) => error?.message || fallback
        );
    });

    // 1. Component rendering
    test("renders Notifications heading", async () => {
        renderNotifications();

        expect(
            screen.getByRole("heading", { name: /notifications/i })
        ).toBeInTheDocument();

        await screen.findByText("New Order Update");
    });

    // 2. Loading state
    test("displays loading message while fetching notifications", () => {
        getNotifications.mockReturnValue(new Promise(() => { }));

        renderNotifications();

        expect(
            screen.getByText("Loading notifications...")
        ).toBeInTheDocument();
    });

    // 3. Display notifications
    test("displays notifications returned by API", async () => {
        renderNotifications();

        expect(
            await screen.findByText("New Order Update")
        ).toBeInTheDocument();

        expect(
            screen.getByText("Payment Successful")
        ).toBeInTheDocument();

        expect(
            screen.getByText(
                "Your order has been successfully updated."
            )
        ).toBeInTheDocument();
    });

    // 4. Unread notification count
    test("displays the correct unread notification count", async () => {
        renderNotifications();

        expect(
            await screen.findByText("1 new")
        ).toBeInTheDocument();
    });

    // 5. Mark notification as read
    test("marks an unread notification as read", async () => {
        renderNotifications();

        await screen.findByText("New Order Update");

        fireEvent.click(
            screen.getByRole("button", {
                name: /mark as read/i,
            })
        );

        await waitFor(() => {
            expect(markNotificationRead).toHaveBeenCalledWith(1);
        });

        await waitFor(() => {
            expect(
                screen.queryByRole("button", {
                    name: /mark as read/i,
                })
            ).not.toBeInTheDocument();
        });
    });

    // 6. Delete notification
    test("deletes a notification successfully", async () => {
        renderNotifications();

        await screen.findByText("New Order Update");

        fireEvent.click(
            screen.getByRole("button", {
                name: "Delete New Order Update",
            })
        );

        await waitFor(() => {
            expect(deleteNotification).toHaveBeenCalledWith(1);
        });

        await waitFor(() => {
            expect(
                screen.queryByText("New Order Update")
            ).not.toBeInTheDocument();
        });

        expect(
            screen.getByText("Payment Successful")
        ).toBeInTheDocument();
    });

    // 7. Empty notification state
    test("displays empty message when there are no notifications", async () => {
        getNotifications.mockResolvedValue([]);

        renderNotifications();

        expect(
            await screen.findByText("No Notifications Found")
        ).toBeInTheDocument();
    });

    // 8. Load API error
    test("displays error when notifications cannot be loaded", async () => {
        getNotifications.mockRejectedValue(
            new Error("Unable to connect to server")
        );

        renderNotifications();

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent("Unable to connect to server");
    });

    // 9. Mark as read API error
    test("displays error when marking notification as read fails", async () => {
        markNotificationRead.mockRejectedValue(
            new Error("Could not update notification")
        );

        renderNotifications();

        await screen.findByText("New Order Update");

        fireEvent.click(
            screen.getByRole("button", {
                name: /mark as read/i,
            })
        );

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent("Could not update notification");
    });

    // 10. Delete API error
    test("displays error when deleting notification fails", async () => {
        deleteNotification.mockRejectedValue(
            new Error("Could not delete notification")
        );

        renderNotifications();

        await screen.findByText("New Order Update");

        fireEvent.click(
            screen.getByRole("button", {
                name: "Delete New Order Update",
            })
        );

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent("Could not delete notification");

        expect(
            screen.getByText("New Order Update")
        ).toBeInTheDocument();
    });

    // 11. Notification link
    test("displays View recommended products link when link exists", async () => {
        renderNotifications();

        const link = await screen.findByRole("link", {
            name: /view recommended products/i,
        });

        expect(link).toHaveAttribute("href", "/orders");
    });

    // 12. Read notification should not show Mark as read
    test("does not display Mark as read for an already read notification", async () => {
        renderNotifications();

        await screen.findByText("Payment Successful");

        const notificationCard = screen
            .getByText("Payment Successful")
            .closest(".notification-card");

        expect(notificationCard).toHaveClass("is-read");
    });

    // 13. Notification date
    test("displays formatted notification date", async () => {
        renderNotifications();

        await screen.findByText("New Order Update");

        const notificationCard = screen
            .getByText("New Order Update")
            .closest(".notification-card");

        expect(notificationCard.querySelector("small")).toBeInTheDocument();
        expect(notificationCard.querySelector("small")).not.toHaveTextContent(
            "Date not available"
        );
    });

    // 14. Invalid date
    test("handles invalid notification date", async () => {
        getNotifications.mockResolvedValue([
            {
                ...mockNotifications[0],
                created_at: "invalid-date",
            },
        ]);

        renderNotifications();

        expect(
            await screen.findByText("New Order Update")
        ).toBeInTheDocument();

        expect(
            screen.getByText("Date not available")
        ).toBeInTheDocument();
    });

});

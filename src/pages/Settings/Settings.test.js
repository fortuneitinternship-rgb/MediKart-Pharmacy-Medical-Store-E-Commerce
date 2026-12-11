
import React from "react";
import {
    render,
    screen,
    fireEvent,
    waitFor,
} from "@testing-library/react";
import "@testing-library/jest-dom";

import Settings from "./Settings";
import { useNavigate } from "react-router-dom";
import { logoutUser } from "../../api/loginApi";

jest.mock("react-router-dom", () => ({
    useNavigate: jest.fn(),
}));

jest.mock("../../api/loginApi", () => ({
    logoutUser: jest.fn(),
}));

jest.mock("./Settings.css", () => ({}));

jest.mock("react-icons/fa", () => ({
    FaUser: () => <span data-testid="user-icon" />,
    FaBell: () => <span data-testid="bell-icon" />,
    FaLock: () => <span data-testid="lock-icon" />,
    FaGlobe: () => <span data-testid="globe-icon" />,
    FaMoon: () => <span data-testid="moon-icon" />,
    FaShoppingBag: () => <span data-testid="shopping-icon" />,
    FaHeart: () => <span data-testid="heart-icon" />,
    FaMapMarkerAlt: () => <span data-testid="location-icon" />,
    FaSignOutAlt: () => <span data-testid="logout-icon" />,
}));

describe("Settings Component", () => {
    let navigateMock;

    let originalLocation;

    beforeAll(() => {
        originalLocation = window.location;
    });

    afterAll(() => {
        window.location = originalLocation;
    });

    beforeEach(() => {
        jest.clearAllMocks();

        navigateMock = jest.fn();
        useNavigate.mockReturnValue(navigateMock);

        logoutUser.mockResolvedValue({});

        window.alert = jest.fn();
    });

    test("renders Settings page", () => {
        render(<Settings />);

        expect(
            screen.getByRole("heading", { name: "Settings" })
        ).toBeInTheDocument();

        expect(
            screen.getByText(
                /manage your medikart account and preferences/i
            )
        ).toBeInTheDocument();
    });

    test("renders all settings sections", () => {
        render(<Settings />);

        ["Account", "Notifications", "Preferences", "Shopping"].forEach(
            (section) => {
                expect(
                    screen.getByRole("heading", { name: section })
                ).toBeInTheDocument();
            }
        );
    });

    test("renders profile and password settings", () => {
        render(<Settings />);

        expect(
            screen.getByRole("heading", { name: "Profile" })
        ).toBeInTheDocument();

        expect(
            screen.getByRole("heading", {
                name: "Password & Security",
            })
        ).toBeInTheDocument();

        expect(
            screen.getByRole("button", { name: "Open" })
        ).toBeInTheDocument();

        expect(
            screen.getByRole("button", { name: "Manage" })
        ).toBeInTheDocument();
    });

    test("renders notification settings", () => {
        render(<Settings />);

        expect(
            screen.getByText("Receive MEDIKART notifications")
        ).toBeInTheDocument();

        expect(
            screen.getByText("Get updates about your orders")
        ).toBeInTheDocument();
    });

    test("notifications are enabled by default", () => {
        render(<Settings />);

        expect(screen.getAllByRole("checkbox")[0]).toBeChecked();
    });

    test("can disable and enable notifications", () => {
        render(<Settings />);

        const notificationToggle =
            screen.getAllByRole("checkbox")[0];

        fireEvent.click(notificationToggle);

        expect(notificationToggle).not.toBeChecked();

        fireEvent.click(notificationToggle);

        expect(notificationToggle).toBeChecked();
    });

    test("order updates are enabled by default", () => {
        render(<Settings />);

        expect(screen.getAllByRole("checkbox")[1]).toBeChecked();
    });

    test("can disable and enable order updates", () => {
        render(<Settings />);

        const orderToggle =
            screen.getAllByRole("checkbox")[1];

        fireEvent.click(orderToggle);

        expect(orderToggle).not.toBeChecked();

        fireEvent.click(orderToggle);

        expect(orderToggle).toBeChecked();
    });

    test("dark mode is disabled by default", () => {
        const { container } = render(<Settings />);

        expect(
            container.querySelector(".settings-page")
        ).not.toHaveClass("dark");

        expect(screen.getAllByRole("checkbox")[2]).not.toBeChecked();
    });

    test("can enable and disable dark mode", () => {
        const { container } = render(<Settings />);

        const darkModeToggle =
            screen.getAllByRole("checkbox")[2];

        const settingsPage =
            container.querySelector(".settings-page");

        fireEvent.click(darkModeToggle);

        expect(darkModeToggle).toBeChecked();
        expect(settingsPage).toHaveClass("dark");

        fireEvent.click(darkModeToggle);

        expect(darkModeToggle).not.toBeChecked();
        expect(settingsPage).not.toHaveClass("dark");
    });

    test("renders English and Hindi language options", () => {
        render(<Settings />);

        const languageSelect = screen.getByRole("combobox");

        expect(languageSelect).toHaveValue("English");

        expect(
            screen.getByRole("option", { name: "English" })
        ).toBeInTheDocument();

        expect(
            screen.getByRole("option", { name: "Hindi" })
        ).toBeInTheDocument();
    });

    test("can change language to Hindi", () => {
        render(<Settings />);

        const languageSelect = screen.getByRole("combobox");

        fireEvent.change(languageSelect, {
            target: { value: "Hindi" },
        });

        expect(languageSelect).toHaveValue("Hindi");
    });

    test("renders shopping options", () => {
        render(<Settings />);

        expect(
            screen.getByRole("heading", { name: "My Orders" })
        ).toBeInTheDocument();

        expect(
            screen.getByRole("heading", { name: "Wishlist" })
        ).toBeInTheDocument();

        expect(
            screen.getByRole("heading", {
                name: "Saved Addresses",
            })
        ).toBeInTheDocument();
    });

    test("renders logout option", () => {
        render(<Settings />);

        expect(
            screen.getByRole("heading", { name: "Logout" })
        ).toBeInTheDocument();

        expect(
            screen.getByText(
                /sign out from your medikart account/i
            )
        ).toBeInTheDocument();
    });

    test("calls logoutUser when logout is clicked", () => {
        render(<Settings />);

        fireEvent.click(
            screen.getByRole("heading", { name: "Logout" })
                .closest(".settings-item")
        );

        expect(logoutUser).toHaveBeenCalledTimes(1);
    });

    test("displays logout success message", () => {
        render(<Settings />);

        fireEvent.click(
            screen.getByRole("heading", { name: "Logout" })
                .closest(".settings-item")
        );

        expect(window.alert).toHaveBeenCalledWith(
            "Logged out successfully!"
        );
    });

    test("navigates to home page after logout", () => {
        render(<Settings />);

        fireEvent.click(
            screen.getByRole("heading", { name: "Logout" })
                .closest(".settings-item")
        );

        expect(navigateMock).toHaveBeenCalledWith(
            "/",
            { replace: true }
        );
    });

    test("does not call navigation when other settings are clicked", () => {
        render(<Settings />);

        fireEvent.click(
            screen.getByRole("heading", { name: "Profile" })
        );

        expect(navigateMock).not.toHaveBeenCalled();
    });

    test("renders all imported icons", () => {
        render(<Settings />);

        expect(screen.getByTestId("user-icon")).toBeInTheDocument();
        expect(screen.getByTestId("bell-icon")).toBeInTheDocument();
        expect(screen.getByTestId("lock-icon")).toBeInTheDocument();
        expect(screen.getByTestId("globe-icon")).toBeInTheDocument();
        expect(screen.getByTestId("moon-icon")).toBeInTheDocument();
        expect(screen.getAllByTestId("shopping-icon").length).toBeGreaterThan(0);
        expect(screen.getByTestId("heart-icon")).toBeInTheDocument();
        expect(screen.getByTestId("location-icon")).toBeInTheDocument();
        expect(screen.getByTestId("logout-icon")).toBeInTheDocument();
    });
});

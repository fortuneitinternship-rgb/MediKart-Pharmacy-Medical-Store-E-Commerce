
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter } from "react-router-dom";

import AccountDropdown from "./AccountDropdown";
import { logoutUser } from "../../api/loginApi";

// Mock logout API
jest.mock("../../api/loginApi", () => ({
    logoutUser: jest.fn(),
}));

// Mock CSS
jest.mock("./AccountDropdown.css", () => ({}));

// Mock navigation
const mockNavigate = jest.fn();

jest.mock("react-router-dom", () => {
    const actual = jest.requireActual("react-router-dom");

    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

describe("AccountDropdown Component", () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    const renderComponent = (props = {}) => {
        return render(
            <MemoryRouter>
                <AccountDropdown {...props} />
            </MemoryRouter>
        );
    };

    test("renders AccountDropdown component", () => {
        renderComponent();

        expect(
            screen.getByText("My Account")
        ).toBeInTheDocument();
    });

    test("renders default username", () => {
        renderComponent();

        expect(
            screen.getByText(/hi,/i)
        ).toBeInTheDocument();
    });

    test("renders provided username", () => {
        renderComponent({ username: "Test User" });

        expect(
            screen.getByText(/test user/i)
        ).toBeInTheDocument();
    });

    test("renders My Profile link", () => {
        renderComponent();

        expect(
            screen.getByRole("link", { name: /my profile/i })
        ).toHaveAttribute("href", "/profile");
    });

    test("renders My Orders link", () => {
        renderComponent();

        expect(
            screen.getByRole("link", { name: /my orders/i })
        ).toHaveAttribute("href", "/orders");
    });

    test("renders Order History link", () => {
        renderComponent();

        expect(
            screen.getByRole("link", { name: /order history/i })
        ).toHaveAttribute("href", "/order-history");
    });

    test("renders Track Order link", () => {
        renderComponent();

        expect(
            screen.getByRole("link", { name: /track order/i })
        ).toHaveAttribute("href", "/track-order");
    });

    test("renders Wishlist link", () => {
        renderComponent();

        expect(
            screen.getByRole("link", { name: /wishlist/i })
        ).toHaveAttribute("href", "/wishlist");
    });

    test("renders My Cart link", () => {
        renderComponent();

        expect(
            screen.getByRole("link", { name: /my cart/i })
        ).toHaveAttribute("href", "/cart");
    });

    test("renders Saved Payments link", () => {
        renderComponent();

        expect(
            screen.getByRole("link", { name: /saved payments/i })
        ).toHaveAttribute("href", "/payments");
    });

    test("renders Saved Addresses link", () => {
        renderComponent();

        expect(
            screen.getByRole("link", { name: /saved addresses/i })
        ).toHaveAttribute("href", "/addresses");
    });

    test("renders Upload Prescription link", () => {
        renderComponent();

        expect(
            screen.getByRole("link", { name: /upload prescription/i })
        ).toHaveAttribute("href", "/upload-prescription");
    });

    test("renders Health Records link", () => {
        renderComponent();

        expect(
            screen.getByRole("link", { name: /health records/i })
        ).toHaveAttribute("href", "/health-records");
    });

    test("renders Offers and Coupons link", () => {
        renderComponent();

        expect(
            screen.getByRole("link", { name: /offers & coupons/i })
        ).toHaveAttribute("href", "/offers");
    });

    test("renders Notifications link", () => {
        renderComponent();

        expect(
            screen.getByRole("link", { name: /notifications/i })
        ).toHaveAttribute("href", "/notifications");
    });

    test("renders Settings link", () => {
        renderComponent();

        expect(
            screen.getByRole("link", { name: /settings/i })
        ).toHaveAttribute("href", "/settings");
    });

    test("renders all 13 navigation links", () => {
        renderComponent();

        expect(screen.getAllByRole("link")).toHaveLength(13);
    });

    test("renders Logout button", () => {
        renderComponent();

        expect(
            screen.getByRole("button", { name: /logout/i })
        ).toBeInTheDocument();
    });

    test("calls logoutUser when Logout is clicked", () => {
        logoutUser.mockReturnValue(undefined);

        renderComponent();

        fireEvent.click(
            screen.getByRole("button", { name: /logout/i })
        );

        expect(logoutUser).toHaveBeenCalledTimes(1);
    });

    test("navigates to home after logout", () => {
        logoutUser.mockReturnValue(undefined);

        renderComponent();

        fireEvent.click(
            screen.getByRole("button", { name: /logout/i })
        );

        expect(mockNavigate).toHaveBeenCalledWith("/", {
            replace: true,
        });
    });

    test("renders account dropdown container", () => {
        const { container } = renderComponent();

        expect(
            container.querySelector(".account-dropdown")
        ).toBeInTheDocument();
    });

    test("renders account header", () => {
        const { container } = renderComponent();

        expect(
            container.querySelector(".account-header")
        ).toBeInTheDocument();
    });

    test("renders account divider", () => {
        const { container } = renderComponent();

        expect(
            container.querySelector(".account-divider")
        ).toBeInTheDocument();
    });

    test("renders logout button with correct CSS class", () => {
        renderComponent();

        expect(
            screen.getByRole("button", { name: /logout/i })
        ).toHaveClass("logout-btn");
    });

    test("renders navigation items with correct CSS class", () => {
        renderComponent();

        const links = screen.getAllByRole("link");

        links.forEach((link) => {
            expect(link).toHaveClass("account-item");
        });
    });
});

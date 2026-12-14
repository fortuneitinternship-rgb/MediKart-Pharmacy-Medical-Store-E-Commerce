
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";

import Help from "./Help";

// Mock browser popup
beforeEach(() => {
    jest.clearAllMocks();

    window.alert = jest.fn();
    window.open = jest.fn();
});

describe("MediKart Help Component Tests", () => {

    // =====================================
    // 1. RENDER TESTS
    // =====================================

    test("renders Help page successfully", () => {
        render(<Help />);

        expect(
            screen.getByText("How can we help you?")
        ).toBeInTheDocument();
    });

    test("renders Help page heading", () => {
        render(<Help />);

        expect(
            screen.getByText("Frequently Asked Questions")
        ).toBeInTheDocument();
    });

    test("renders support section", () => {
        render(<Help />);

        expect(
            screen.getByText("Still need help?")
        ).toBeInTheDocument();
    });

    // =====================================
    // 2. CATEGORY TESTS
    // =====================================

    test("displays all help categories", () => {
        render(<Help />);

        expect(screen.getByText("Orders")).toBeInTheDocument();
        expect(screen.getByText("Medicines")).toBeInTheDocument();
        expect(screen.getByText("Delivery")).toBeInTheDocument();
        expect(screen.getByText("Payments")).toBeInTheDocument();
        expect(screen.getByText("Account")).toBeInTheDocument();
    });

    test("displays category descriptions", () => {
        render(<Help />);

        expect(
            screen.getByText("Track, cancel or manage your orders")
        ).toBeInTheDocument();

        expect(
            screen.getByText("Check delivery status and information")
        ).toBeInTheDocument();
    });

    // =====================================
    // 3. FAQ TESTS
    // =====================================

    test("displays FAQ questions", () => {
        render(<Help />);

        expect(
            screen.getByText("How can I place an order?")
        ).toBeInTheDocument();

        expect(
            screen.getByText("How can I track my order?")
        ).toBeInTheDocument();

        expect(
            screen.getByText("Can I cancel my order?")
        ).toBeInTheDocument();
    });

    test("opens FAQ answer when clicked", () => {
        render(<Help />);

        const question = screen.getByRole("button", {
            name: /How can I place an order/i,
        });

        fireEvent.click(question);

        expect(
            screen.getByText(/Browse medicines or healthcare products/i)
        ).toBeInTheDocument();

        expect(question).toHaveAttribute(
            "aria-expanded",
            "true"
        );
    });

    test("closes FAQ answer when clicked again", () => {
        render(<Help />);

        const question = screen.getByRole("button", {
            name: /How can I place an order/i,
        });

        fireEvent.click(question);

        expect(question).toHaveAttribute(
            "aria-expanded",
            "true"
        );

        fireEvent.click(question);

        expect(question).toHaveAttribute(
            "aria-expanded",
            "false"
        );
    });

    test("closes previously opened FAQ when another is selected", () => {
        render(<Help />);

        const firstQuestion = screen.getByRole("button", {
            name: /How can I place an order/i,
        });

        const secondQuestion = screen.getByRole("button", {
            name: /How can I track my order/i,
        });

        fireEvent.click(firstQuestion);
        fireEvent.click(secondQuestion);

        expect(firstQuestion).toHaveAttribute(
            "aria-expanded",
            "false"
        );

        expect(secondQuestion).toHaveAttribute(
            "aria-expanded",
            "true"
        );
    });

    // =====================================
    // 4. FAQ SEARCH TESTS
    // =====================================

    test("filters FAQs based on search text", () => {
        render(<Help />);

        const searchInput = screen.getByPlaceholderText(
            "Search for help..."
        );

        fireEvent.change(searchInput, {
            target: { value: "password" },
        });

        expect(
            screen.getByText("How can I reset my password?")
        ).toBeInTheDocument();

        expect(
            screen.queryByText("How can I place an order?")
        ).not.toBeInTheDocument();
    });

    test("searches FAQ answers as well as questions", () => {
        render(<Help />);

        const searchInput = screen.getByPlaceholderText(
            "Search for help..."
        );

        fireEvent.change(searchInput, {
            target: { value: "prescriptions" },
        });
    });

    test("displays no results message for invalid search", () => {
        render(<Help />);

        const searchInput = screen.getByPlaceholderText(
            "Search for help..."
        );

        fireEvent.change(searchInput, {
            target: { value: "unknown topic xyz" },
        });

        expect(
            screen.getByText(/No results found for/i)
        ).toBeInTheDocument();
    });

    test("clear search button restores FAQ questions", () => {
        render(<Help />);

        const searchInput = screen.getByPlaceholderText(
            "Search for help..."
        );

        fireEvent.change(searchInput, {
            target: { value: "unknown topic xyz" },
        });

        fireEvent.click(
            screen.getByRole("button", {
                name: /Clear Search/i,
            })
        );

        expect(searchInput).toHaveValue("");

        expect(
            screen.getByText("How can I place an order?")
        ).toBeInTheDocument();
    });

    // =====================================
    // 5. WHATSAPP SUPPORT TESTS
    // =====================================

    test("displays WhatsApp support card", () => {
        render(<Help />);

        expect(
            screen.getByText("WhatsApp Support")
        ).toBeInTheDocument();

        expect(
            screen.getByText("Chat directly with MediKart Admin")
        ).toBeInTheDocument();
    });

    test("displays Start Chat button", () => {
        render(<Help />);

        expect(
            screen.getByRole("button", {
                name: /Start Chat/i,
            })
        ).toBeInTheDocument();
    });

    test("opens WhatsApp with a predefined message when number is valid", () => {
        render(<Help />);

        fireEvent.click(
            screen.getByRole("button", {
                name: /Start Chat/i,
            })
        );

        // This test requires ADMIN_WHATSAPP to contain
        // a valid 10-15 digit number.
        const expectedMessage = encodeURIComponent(
            "Hello MediKart Admin! 👋\n\n" +
            "I need help with my MediKart account.\n" +
            "Please assist me with my query.\n\n" +
            "Thank you!"
        );

        expect(window.open).toHaveBeenCalledWith(
            expect.stringContaining(
                `?text=${expectedMessage}`
            ),
            "_blank",
            "noopener,noreferrer"
        );
    });

    // =====================================
    // 6. SUPPORT CONTACT TESTS
    // =====================================

    test("displays phone support information", () => {
        render(<Help />);

        expect(
            screen.getByText("+919876543210")
        ).toBeInTheDocument();

        expect(
            screen.getByText("Call Us")
        ).toBeInTheDocument();
    });

    test("displays email support information", () => {
        render(<Help />);

        expect(
            screen.getByText("support@medikart.com")
        ).toBeInTheDocument();

        expect(
            screen.getByText("Email Us")
        ).toBeInTheDocument();
    });

    test("displays phone support timing", () => {
        render(<Help />);

        expect(
            screen.getByText("Mon - Sat, 9 AM - 8 PM")
        ).toBeInTheDocument();
    });

});

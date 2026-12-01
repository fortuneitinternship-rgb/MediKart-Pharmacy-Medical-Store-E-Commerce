
import React from "react";
import { render, screen } from "@testing-library/react";
import DeliveryList from "../DeliveryList";

// Mock DeliveryDashboard
jest.mock("../DeliveryDashboard", () => {
    return function MockDeliveryDashboard() {
        return (
            <div data-testid="delivery-dashboard">
                Delivery Dashboard Content
            </div>
        );
    };
});

describe("DeliveryList Component", () => {

    // Test 1: Component renders successfully
    test("renders DeliveryList component without crashing", () => {
        render(<DeliveryList />);

        expect(
            screen.getByTestId("delivery-dashboard")
        ).toBeInTheDocument();
    });

    // Test 2: Displays DeliveryDashboard
    test("renders DeliveryDashboard component", () => {
        render(<DeliveryList />);

        expect(
            screen.getByText("Delivery Dashboard Content")
        ).toBeInTheDocument();
    });

    // Test 3: Renders dashboard exactly once
    test("renders DeliveryDashboard only once", () => {
        render(<DeliveryList />);

        expect(
            screen.getAllByTestId("delivery-dashboard")
        ).toHaveLength(1);
    });

    // Test 4: Does not render duplicate dashboard content
    test("does not display duplicate dashboard content", () => {
        render(<DeliveryList />);

        expect(
            screen.getAllByText("Delivery Dashboard Content")
        ).toHaveLength(1);
    });

    // Test 5: Dashboard is visible
    test("displays dashboard content visibly", () => {
        render(<DeliveryList />);

        expect(
            screen.getByTestId("delivery-dashboard")
        ).toBeVisible();
    });

    // Test 6: Dashboard is present in the document
    test("contains dashboard inside the rendered document", () => {
        const { container } = render(<DeliveryList />);

        expect(
            container.querySelector('[data-testid="delivery-dashboard"]')
        ).not.toBeNull();
    });

    // Test 7: No additional content is rendered
    test("renders only the DeliveryDashboard component", () => {
        const { container } = render(<DeliveryList />);

        expect(container.children).toHaveLength(1);

        expect(
            container.firstChild
        ).toHaveAttribute("data-testid", "delivery-dashboard");
    });

});

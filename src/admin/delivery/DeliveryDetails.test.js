
import React from "react";
import {
    render,
    screen,
    waitFor,
} from "@testing-library/react";

import { MemoryRouter, Route, Routes } from "react-router-dom";
import DeliveryDetails from "../DeliveryDetails";
import { deliveryApi } from "../../services/deliveryApi";

jest.mock("../../services/deliveryApi", () => ({
    deliveryApi: {
        getById: jest.fn(),
    },
}));

jest.mock("../Delivery.css", () => ({}));

const mockDelivery = {
    id: 1,
    order_id: 101,
    customer_name: "Customer One",
    tracking_id: "MKD-TRACK001",
    delivery_person: "Delivery Partner",
    delivery_phone: "9876543210",
    delivery_address: "Delivery Address",
    status: "Pending",
    estimated_delivery: "2026-12-05T10:00:00",
};

const renderComponent = (id = "1") => {
    return render(
        <MemoryRouter initialEntries={[`/admin/deliveries/${id}`]}>
            <Routes>
                <Route
                    path="/admin/deliveries/:id"
                    element={<DeliveryDetails />}
                />
            </Routes>
        </MemoryRouter>
    );
};

beforeEach(() => {
    jest.clearAllMocks();
});

describe("DeliveryDetails Component", () => {

    // 1. Loading state

    test("displays loading message while fetching delivery details", () => {
        deliveryApi.getById.mockReturnValue(new Promise(() => { }));

        renderComponent();

        expect(
            screen.getByText("Loading delivery details...")
        ).toBeInTheDocument();
    });

    // 2. Fetch delivery details

    test("calls delivery API with correct delivery ID", async () => {
        deliveryApi.getById.mockResolvedValue(mockDelivery);

        renderComponent("1");

        await waitFor(() => {
            expect(deliveryApi.getById).toHaveBeenCalledWith("1");
        });
    });

    // 3. Render heading

    test("renders delivery tracking heading", async () => {
        deliveryApi.getById.mockResolvedValue(mockDelivery);

        renderComponent();

        expect(
            await screen.findByText("Delivery Tracking")
        ).toBeInTheDocument();
    });

    // 4. Display order ID

    test("displays correct order ID", async () => {
        deliveryApi.getById.mockResolvedValue(mockDelivery);

        renderComponent();

        expect(
            await screen.findByText("Order #101")
        ).toBeInTheDocument();
    });

    // 5. Display tracking ID

    test("displays tracking ID", async () => {
        deliveryApi.getById.mockResolvedValue(mockDelivery);

        renderComponent();

        expect(
            await screen.findByText("Tracking ID: MKD-TRACK001")
        ).toBeInTheDocument();
    });

    // 6. Customer information

    test("displays customer name", async () => {
        deliveryApi.getById.mockResolvedValue(mockDelivery);

        renderComponent();

        expect(
            await screen.findByText("Customer: Customer One")
        ).toBeInTheDocument();
    });

    // 7. Delivery partner

    test("displays delivery partner name", async () => {
        deliveryApi.getById.mockResolvedValue(mockDelivery);

        renderComponent();

        expect(
            await screen.findByText("Delivery Partner: Delivery Partner")
        ).toBeInTheDocument();
    });

    // 8. Delivery phone

    test("displays delivery phone number", async () => {
        deliveryApi.getById.mockResolvedValue(mockDelivery);

        renderComponent();

        expect(
            await screen.findByText("Phone: 9876543210")
        ).toBeInTheDocument();
    });

    // 9. Delivery address

    test("displays delivery address", async () => {
        deliveryApi.getById.mockResolvedValue(mockDelivery);

        renderComponent();

        expect(
            await screen.findByText("Address: Delivery Address")
        ).toBeInTheDocument();
    });

    // 10. Delivery progress heading

    test("displays delivery progress heading", async () => {
        deliveryApi.getById.mockResolvedValue(mockDelivery);

        renderComponent();

        expect(
            await screen.findByText("Delivery Progress")
        ).toBeInTheDocument();
    });

    // 11. Delivery progress steps

    test("renders all delivery progress steps", async () => {
        deliveryApi.getById.mockResolvedValue(mockDelivery);

        renderComponent();

        const steps = [
            "Pending",
            "Confirmed",
            "Packed",
            "Shipped",
            "Out for Delivery",
            "Delivered",
        ];

        for (const step of steps) {
            expect(
                await screen.findByText(step, { selector: "div" })
            ).toBeInTheDocument();
        }
    });

    // 12. Pending status

    test("displays pending delivery status", async () => {
        deliveryApi.getById.mockResolvedValue(mockDelivery);

        renderComponent();

        expect(
            await screen.findByText("Current Status: Pending")
        ).toBeInTheDocument();
    });

    // 13. Delivered status

    test("displays delivered delivery status", async () => {
        deliveryApi.getById.mockResolvedValue({
            ...mockDelivery,
            status: "Delivered",
        });

        renderComponent();

        expect(
            await screen.findByText("Current Status: Delivered")
        ).toBeInTheDocument();
    });

    // 14. Estimated delivery date

    test("displays estimated delivery date", async () => {
        deliveryApi.getById.mockResolvedValue(mockDelivery);

        renderComponent();

        const expectedDate = new Date(
            mockDelivery.estimated_delivery
        ).toLocaleString();

        expect(
            await screen.findByText(`Estimated Delivery: ${expectedDate}`)
        ).toBeInTheDocument();
    });

    // 15. Missing estimated delivery

    test("displays fallback when estimated delivery is unavailable", async () => {
        deliveryApi.getById.mockResolvedValue({
            ...mockDelivery,
            estimated_delivery: null,
        });

        renderComponent();

        expect(
            await screen.findByText("Not available")
        ).toBeInTheDocument();
    });

    // 16. Missing customer information

    test("displays fallback for missing customer name", async () => {
        deliveryApi.getById.mockResolvedValue({
            ...mockDelivery,
            customer_name: null,
        });

        renderComponent();

        expect(
            await screen.findByText("Customer: N/A")
        ).toBeInTheDocument();
    });

    // 17. Missing delivery partner

    test("displays fallback for missing delivery partner", async () => {
        deliveryApi.getById.mockResolvedValue({
            ...mockDelivery,
            delivery_person: null,
        });

        renderComponent();

        expect(
            await screen.findByText("Delivery Partner: Not Assigned")
        ).toBeInTheDocument();
    });

    // 18. Missing phone number

    test("displays fallback for missing delivery phone", async () => {
        deliveryApi.getById.mockResolvedValue({
            ...mockDelivery,
            delivery_phone: null,
        });

        renderComponent();

        expect(
            await screen.findByText("Phone: N/A")
        ).toBeInTheDocument();
    });

    // 19. Missing address

    test("displays fallback for missing delivery address", async () => {
        deliveryApi.getById.mockResolvedValue({
            ...mockDelivery,
            delivery_address: null,
        });

        renderComponent();

        expect(
            await screen.findByText("Address: N/A")
        ).toBeInTheDocument();
    });

    // 20. API error

    test("displays API error when delivery details cannot load", async () => {
        deliveryApi.getById.mockRejectedValue(
            new Error("Unable to load delivery details")
        );

        renderComponent();

        expect(
            await screen.findByText("Unable to load delivery details")
        ).toBeInTheDocument();
    });

    // 21. Different delivery ID

    test("fetches delivery details using another route ID", async () => {
        deliveryApi.getById.mockResolvedValue(mockDelivery);

        renderComponent("25");

        await waitFor(() => {
            expect(deliveryApi.getById).toHaveBeenCalledWith("25");
        });
    });

    // 22. Failed delivery

    test("displays failed delivery status", async () => {
        deliveryApi.getById.mockResolvedValue({
            ...mockDelivery,
            status: "Failed",
        });

        renderComponent();

        expect(
            await screen.findByText("Current Status: Failed")
        ).toBeInTheDocument();
    });

    // 23. Returned delivery

    test("displays returned delivery status", async () => {
        deliveryApi.getById.mockResolvedValue({
            ...mockDelivery,
            status: "Returned",
        });

        renderComponent();

        expect(
            await screen.findByText("Current Status: Returned")
        ).toBeInTheDocument();
    });

    // 24. Cancelled delivery

    test("displays cancelled delivery status", async () => {
        deliveryApi.getById.mockResolvedValue({
            ...mockDelivery,
            status: "Cancelled",
        });

        renderComponent();

        expect(
            await screen.findByText("Current Status: Cancelled")
        ).toBeInTheDocument();
    });
});

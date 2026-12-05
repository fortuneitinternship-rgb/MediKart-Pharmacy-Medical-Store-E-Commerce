
import React from "react";
import {
    render,
    screen,
    fireEvent,
    waitFor,
} from "@testing-library/react";

import DeliveryDashboard from "../DeliveryDashboard";
import { deliveryApi } from "../../services/deliveryApi";
import { getApiErrorMessage } from "../../../services/api";

jest.mock("../../services/deliveryApi", () => ({
    deliveryApi: {
        getStats: jest.fn(),
        getAll: jest.fn(),
        getAgents: jest.fn(),
        createAgent: jest.fn(),
        sendOTP: jest.fn(),
        update: jest.fn(),
    },
}));

jest.mock("../../../services/api", () => ({
    getApiErrorMessage: jest.fn(
        (error, fallback) => error?.message || fallback
    ),
}));

jest.mock("../Delivery.css", () => ({}));

const mockStats = {
    total: 0,
    pending: 0,
    confirmed: 0,
    packed: 0,
    shipped: 0,
    out_for_delivery: 0,
    delivered: 0,
    failed: 0,
    returned: 0,
    cancelled: 0,
};

const mockDeliveries = [
    {
        id: 1,
        order_id: 101,
        order_number: "MK-101",
        delivery_agent_id: 21,
        customer_name: "Customer One",
        tracking_id: "MKD-TRACK001",
        delivery_person: "Delivery Partner",
        delivery_phone: "9876543210",
        status: "Pending",
    },
];

const renderDashboard = async () => {
    render(<DeliveryDashboard />);

    await screen.findByText("Delivery Management");
};

beforeEach(() => {
    jest.clearAllMocks();

    deliveryApi.getStats.mockResolvedValue({ ...mockStats });
    deliveryApi.getAll.mockResolvedValue([]);
    deliveryApi.getAgents.mockResolvedValue([
        { id: 21, name: "Delivery Partner", phone: "9876543210" },
    ]);
    deliveryApi.createAgent.mockResolvedValue({});
    deliveryApi.sendOTP.mockResolvedValue({ message: "Delivery code sent." });
    deliveryApi.update.mockResolvedValue({});
});

describe("DeliveryDashboard Component", () => {

    // 1. Render dashboard

    test("renders delivery dashboard heading", async () => {
        await renderDashboard();

        expect(
            screen.getByText("Delivery Management")
        ).toBeInTheDocument();

        expect(
            screen.getByText(
                "Manage and monitor all MEDIKART deliveries."
            )
        ).toBeInTheDocument();
    });

    // 2. Dashboard statistics

    test("displays all delivery statistics", async () => {
        deliveryApi.getStats.mockResolvedValue({
            total: 100,
            pending: 10,
            confirmed: 15,
            packed: 12,
            shipped: 18,
            out_for_delivery: 20,
            delivered: 15,
            failed: 5,
            returned: 3,
            cancelled: 2,
        });

        await renderDashboard();

        expect(screen.getByText("Total Deliveries")).toBeInTheDocument();
        expect(screen.getByText("Pending")).toBeInTheDocument();
        expect(screen.getByText("Delivered")).toBeInTheDocument();
        expect(screen.getByText("Returned")).toBeInTheDocument();
        expect(screen.getByText("Cancelled")).toBeInTheDocument();

        expect(screen.getByText("100")).toBeInTheDocument();
        expect(screen.getByText("10")).toBeInTheDocument();
    });

    // 3. Fetch delivery records

    test("loads delivery records successfully", async () => {
        deliveryApi.getAll.mockResolvedValue(mockDeliveries);

        await renderDashboard();

        expect(
            await screen.findByText("MK-101")
        ).toBeInTheDocument();

        expect(screen.getByText("Customer One")).toBeInTheDocument();
        expect(screen.getByText("MKD-TRACK001")).toBeInTheDocument();
    });

    // 4. Empty delivery records

    test("displays empty message when no deliveries exist", async () => {
        deliveryApi.getAll.mockResolvedValue([]);

        await renderDashboard();

        expect(
            await screen.findByText("No deliveries found.")
        ).toBeInTheDocument();
    });

    // 5. Search deliveries

    test("filters deliveries using search input", async () => {
        deliveryApi.getAll.mockResolvedValue(mockDeliveries);

        await renderDashboard();

        await screen.findByText("MK-101");

        const searchInput = screen.getByPlaceholderText(
            "Search customer, order or tracking ID..."
        );

        fireEvent.change(searchInput, {
            target: { value: "Customer One" },
        });

        await waitFor(() => {
            expect(deliveryApi.getAll).toHaveBeenLastCalledWith(
                "Customer One",
                ""
            );
        });
    });

    // 6. Filter delivery status

    test("filters deliveries by status", async () => {
        await renderDashboard();

        const statusFilter = screen.getByDisplayValue("All Statuses");

        fireEvent.change(statusFilter, {
            target: { value: "Pending" },
        });

        await waitFor(() => {
            expect(deliveryApi.getAll).toHaveBeenLastCalledWith(
                "",
                "Pending"
            );
        });
    });

    // 7. Update delivery status

    test("updates delivery status successfully", async () => {
        deliveryApi.getAll.mockResolvedValue(mockDeliveries);

        await renderDashboard();

        await screen.findByText("MK-101");

        const statusSelect = screen.getAllByRole("combobox").find(
            (select) => select.value === "Pending" &&
                select.options.length > 1
        );

        fireEvent.change(statusSelect, {
            target: { value: "Confirmed" },
        });

        await waitFor(() => {
            expect(deliveryApi.update).toHaveBeenCalledWith(
                1,
                { status: "Confirmed" }
            );
        });
    });

    // 8. Update status failure

    test("displays error when delivery status update fails", async () => {
        deliveryApi.getAll.mockResolvedValue(mockDeliveries);
        deliveryApi.update.mockRejectedValue(
            new Error("Status update failed")
        );

        await renderDashboard();

        await screen.findByText("MK-101");

        const statusSelect = screen.getAllByRole("combobox").find(
            (select) => select.value === "Pending" &&
                select.options.length > 1
        );

        fireEvent.change(statusSelect, {
            target: { value: "Confirmed" },
        });

        expect(
            await screen.findByText("Status update failed")
        ).toBeInTheDocument();
    });

    // 9. Delivery partner selection

    test("allows selecting a delivery partner account", async () => {
        deliveryApi.getAll.mockResolvedValue(mockDeliveries);
        deliveryApi.getAgents.mockResolvedValue([
            { id: 21, name: "New Partner", phone: "9123456789" },
        ]);

        await renderDashboard();

        await screen.findByText("MK-101");

        const partnerInput = screen.getByLabelText(
            "Delivery partner for MK-101"
        );

        fireEvent.change(partnerInput, {
            target: { value: "21" },
        });

        expect(partnerInput).toHaveValue("21");
    });

    // 10. Save delivery assignment

    test("saves delivery partner assignment successfully", async () => {
        deliveryApi.getAll.mockResolvedValue(mockDeliveries);
        deliveryApi.getAgents.mockResolvedValue([
            { id: 21, name: "Assigned Partner", phone: "9123456789" },
        ]);

        await renderDashboard();

        await screen.findByText("MK-101");

        fireEvent.change(
            screen.getByLabelText("Delivery partner for MK-101"),
            { target: { value: "21" } }
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Save assignment",
            })
        );

        await waitFor(() => {
            expect(deliveryApi.update).toHaveBeenCalledWith(
                1,
                { delivery_agent_id: 21 }
            );
        });
    });

    test("sends customer OTP for an assigned shipped delivery", async () => {
        deliveryApi.getAll.mockResolvedValue([
            { ...mockDeliveries[0], delivery_agent_id: 21, status: "Shipped" },
        ]);
        deliveryApi.getAgents.mockResolvedValue([
            { id: 21, name: "Assigned Partner", phone: "9123456789" },
        ]);

        await renderDashboard();
        await screen.findByText("MK-101");
        fireEvent.click(screen.getByRole("button", {
            name: "Send customer OTP",
        }));

        await waitFor(() => {
            expect(deliveryApi.sendOTP).toHaveBeenCalledWith(1);
        });
    });

    // 11. Save assignment failure

    test("displays error when assignment save fails", async () => {
        deliveryApi.getAll.mockResolvedValue(mockDeliveries);
        deliveryApi.getAgents.mockResolvedValue([
            { id: 21, name: "Assigned Partner", phone: "9123456789" },
        ]);
        deliveryApi.update.mockRejectedValue(
            new Error("Assignment save failed")
        );

        await renderDashboard();

        await screen.findByText("MK-101");

        fireEvent.change(
            screen.getByLabelText("Delivery partner for MK-101"),
            { target: { value: "21" } }
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: "Save assignment",
            })
        );

        expect(
            await screen.findByText("Assignment save failed")
        ).toBeInTheDocument();
    });

    // 12. Refresh dashboard

    test("refreshes delivery records when refresh is clicked", async () => {
        await renderDashboard();

        const initialCalls = deliveryApi.getAll.mock.calls.length;

        fireEvent.click(
            screen.getByRole("button", { name: "Refresh" })
        );

        await waitFor(() => {
            expect(deliveryApi.getAll).toHaveBeenCalledTimes(
                initialCalls + 1
            );
        });
    });

    // 13. API loading error

    test("displays error when delivery records cannot load", async () => {
        deliveryApi.getStats.mockRejectedValue(
            new Error("Unable to connect to server")
        );

        await renderDashboard();

        expect(
            await screen.findByText("Unable to connect to server")
        ).toBeInTheDocument();

        expect(getApiErrorMessage).toHaveBeenCalled();
    });

    // 14. Missing customer information

    test("displays fallback values for missing customer information", async () => {
        deliveryApi.getAll.mockResolvedValue([
            {
                id: 2,
                order_id: 102,
                customer_name: null,
                tracking_id: "MKD-TRACK002",
                delivery_person: null,
                delivery_phone: null,
                status: "Pending",
            },
        ]);

        await renderDashboard();

        expect(
            await screen.findByText("#102")
        ).toBeInTheDocument();

        expect(screen.getByText("N/A")).toBeInTheDocument();
    });

    // 15. Status transition options

    test("shows only valid next statuses for the current delivery status", async () => {
        deliveryApi.getAll.mockResolvedValue(mockDeliveries);

        await renderDashboard();

        await screen.findByText("MK-101");

        const statusSelect = screen.getAllByRole("combobox").find(
            (select) => select.value === "Pending" &&
                select.options.length > 1
        );

        expect(statusSelect).toBeInTheDocument();
        expect(
            Array.from(statusSelect.options).map((option) => option.value)
        ).toEqual(["Pending", "Confirmed", "Failed", "Cancelled"]);
    });

    // 17. Delivered status is terminal

    test("does not offer further status changes after delivery is completed", async () => {
        deliveryApi.getAll.mockResolvedValue([
            {
                ...mockDeliveries[0],
                status: "Delivered",
            },
        ]);

        await renderDashboard();

        await screen.findByText("MK-101");

        const statusSelect = screen.getAllByRole("combobox").find(
            (select) => select.value === "Delivered"
        );

        expect(statusSelect).toBeInTheDocument();
        expect(statusSelect.options).toHaveLength(1);
    });

    // 18. Tracking and customer information

    test("renders tracking and delivery partner information", async () => {
        deliveryApi.getAll.mockResolvedValue(mockDeliveries);

        await renderDashboard();

        expect(
            await screen.findByText("MKD-TRACK001")
        ).toBeInTheDocument();

        expect(screen.getByText("Delivery Partner")).toBeInTheDocument();
        expect(screen.getByText("98xxxxxx10")).toBeInTheDocument();
    });

    // 19. Error message fallback

    test("uses fallback error message when error has no message", async () => {
        deliveryApi.getAll.mockRejectedValue({});

        await renderDashboard();

        expect(
            await screen.findByText("Unable to load delivery records.")
        ).toBeInTheDocument();
    });

});

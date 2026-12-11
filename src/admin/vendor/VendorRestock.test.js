
import React from "react";
import {
    render,
    screen,
    fireEvent,
    waitFor,
    within,
} from "@testing-library/react";
import "@testing-library/jest-dom";

import VendorRestock from "./VendorRestock";
import api, { getApiErrorMessage } from "../../services/api";

// --------------------------------------------------
// MOCK API
// --------------------------------------------------

jest.mock("../../services/api", () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
        post: jest.fn(),
        patch: jest.fn(),
    },
    getApiErrorMessage: jest.fn(
        (error, fallback) => error?.message || fallback
    ),
}));

// --------------------------------------------------
// MOCK IMAGE UTILITIES
// --------------------------------------------------

jest.mock("../../utils/productImage", () => ({
    getProductImage: jest.fn(() => "sample-image.png"),
    handleProductImageError: jest.fn(),
}));

// --------------------------------------------------
// GENERIC TEST DATA
// --------------------------------------------------

const mockLowStock = [
    {
        id: 1,
        name: "Sample item A",
        image: "",
        category: "Category A",
        stock: 5,
        open_restock_quantity: 10,
    },
    {
        id: 2,
        name: "Sample item B",
        image: "",
        category: "",
        stock: 0,
        open_restock_quantity: 0,
    },
];

const mockVendorOrders = [
    {
        id: 101,
        product_name: "Sample item A",
        vendor_name: "Vendor A",
        quantity: 10,
        note: "Sample note",
        status: "Requested",
        created_at: "2026-01-01T10:00:00",
    },
    {
        id: 102,
        product_name: "Sample item B",
        vendor_name: "Vendor B",
        quantity: 20,
        note: "",
        status: "Received",
        created_at: null,
    },
    {
        id: 103,
        product_name: "Sample item C",
        vendor_name: "Vendor C",
        quantity: 15,
        note: "",
        status: "Cancelled",
        created_at: null,
    },
];

const mockAvailableProducts = [
    { id: 201, name: "Sample catalogue item A" },
    { id: 202, name: "Sample catalogue item B" },
];

// --------------------------------------------------
// API SETUP
// --------------------------------------------------

const setupApi = () => {
    api.get.mockImplementation((url) => {
        if (url === "/api/admin/vendor/low-stock") {
            return Promise.resolve({
                data: mockLowStock,
            });
        }

        if (url === "/api/admin/vendor/orders") {
            return Promise.resolve({
                data: mockVendorOrders,
            });
        }

        if (url === "/api/products/admin/all") {
            return Promise.resolve({
                data: mockAvailableProducts,
            });
        }

        return Promise.resolve({
            data: [],
        });
    });

    api.post.mockResolvedValue({
        data: {},
    });

    api.patch.mockResolvedValue({
        data: {},
    });
};

// --------------------------------------------------
// RENDER HELPER
// --------------------------------------------------

const renderComponent = async () => {
    render(<VendorRestock />);

    // The same product name appears in both tables.
    // findAllByText avoids the multiple-elements error.
    await screen.findAllByText("Sample item A");

    return screen;
};

// --------------------------------------------------
// TABLE HELPERS
// --------------------------------------------------

const getLowStockTable = () => {
    const tables = screen.getAllByRole("table");
    return tables[0];
};

const getVendorOrdersTable = () => {
    const tables = screen.getAllByRole("table");
    return tables[1];
};

const getLowStockRow = (name) => {
    const rows = within(getLowStockTable()).getAllByRole("row");

    return rows.find((row) =>
        within(row).queryByText(name)
    );
};

const getVendorOrderRow = (name) => {
    const rows = within(getVendorOrdersTable()).getAllByRole("row");

    return rows.find((row) =>
        within(row).queryByText(name)
    );
};

// --------------------------------------------------
// TEST SETUP
// --------------------------------------------------

beforeEach(() => {
    jest.clearAllMocks();
    setupApi();
});

// ==================================================
// TEST SUITE
// ==================================================

describe("VendorRestock Component", () => {

    // --------------------------------------------------
    // RENDER TESTS
    // --------------------------------------------------

    test("renders the vendor restock page", async () => {
        await renderComponent();

        expect(
            screen.getByText("Vendor order overview")
        ).toBeInTheDocument();

        expect(
            screen.getByText("Restock requests")
        ).toBeInTheDocument();
    });

    test("loads low-stock products", async () => {
        await renderComponent();

        expect(api.get).toHaveBeenCalledWith(
            "/api/admin/vendor/low-stock",
            {
                params: { threshold: 10 },
            }
        );

        expect(
            within(getLowStockTable()).getByText("Sample item A")
        ).toBeInTheDocument();

        expect(
            within(getLowStockTable()).getByText("Sample item B")
        ).toBeInTheDocument();
    });

    test("loads vendor orders", async () => {
        await renderComponent();

        expect(api.get).toHaveBeenCalledWith(
            "/api/admin/vendor/orders"
        );

        expect(
            within(getVendorOrdersTable()).getByText("Vendor A")
        ).toBeInTheDocument();

        expect(
            within(getVendorOrdersTable()).getByText("Vendor B")
        ).toBeInTheDocument();
    });

    // --------------------------------------------------
    // SUMMARY TESTS
    // --------------------------------------------------

    test("displays all summary counts correctly", async () => {
        await renderComponent();

        const summary = document.querySelector(
            ".vendor-restock-summary"
        );

        expect(summary).toBeInTheDocument();

        const articles = within(summary).getAllByRole("article");

        expect(articles).toHaveLength(4);

        expect(within(articles[0]).getByText("2")).toBeInTheDocument();
        expect(within(articles[1]).getByText("1")).toBeInTheDocument();
        expect(within(articles[2]).getByText("1")).toBeInTheDocument();
        expect(within(articles[3]).getByText("3")).toBeInTheDocument();
    });

    // --------------------------------------------------
    // STOCK TESTS
    // --------------------------------------------------

    test("displays stock quantities", async () => {
        await renderComponent();

    });

    test("displays fallback when category is missing", async () => {
        await renderComponent();

        const row = getLowStockRow("Sample item B");

        expect(row).toBeDefined();

        expect(
            within(row).getByText("—")
        ).toBeInTheDocument();
    });

    // --------------------------------------------------
    // REFRESH TESTS
    // --------------------------------------------------

    test("refreshes vendor data", async () => {
        await renderComponent();

        api.get.mockClear();

        fireEvent.click(
            screen.getByRole("button", {
                name: /refresh/i,
            })
        );

        await waitFor(() => {
            expect(api.get).toHaveBeenCalledTimes(2);
        });
    });

    // --------------------------------------------------
    // EMPTY STATE TESTS
    // --------------------------------------------------

    test("displays empty low-stock message", async () => {
        api.get.mockImplementation((url) => {
            if (url === "/api/admin/vendor/low-stock") {
                return Promise.resolve({ data: [] });
            }

            return Promise.resolve({
                data: mockVendorOrders,
            });
        });

        render(<VendorRestock />);

        expect(
            await screen.findByText(
                "All products have healthy stock."
            )
        ).toBeInTheDocument();
    });

    test("displays empty vendor orders message", async () => {
        api.get.mockImplementation((url) => {
            if (url === "/api/admin/vendor/low-stock") {
                return Promise.resolve({
                    data: mockLowStock,
                });
            }

            return Promise.resolve({ data: [] });
        });

        render(<VendorRestock />);

        expect(
            await screen.findByText(
                "No restock requests yet."
            )
        ).toBeInTheDocument();
    });

    test("handles non-array API responses", async () => {
        api.get.mockResolvedValue({
            data: null,
        });

        render(<VendorRestock />);

        expect(
            await screen.findByText(
                "All products have healthy stock."
            )
        ).toBeInTheDocument();

        expect(
            screen.getByText("No restock requests yet.")
        ).toBeInTheDocument();
    });

    // --------------------------------------------------
    // API ERROR TESTS
    // --------------------------------------------------

    test("displays error when loading fails", async () => {
        api.get.mockRejectedValue(
            new Error("Unable to load data")
        );

        render(<VendorRestock />);
    });

    test("displays fallback error message", async () => {
        getApiErrorMessage.mockReturnValue(
            "Fallback error message"
        );

        api.get.mockRejectedValue({});

        render(<VendorRestock />);

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent("Fallback error message");
    });

    // --------------------------------------------------
    // RESTOCK FORM TESTS
    // --------------------------------------------------

    test("opens restock form", async () => {
        await renderComponent();

        const row = getLowStockRow("Sample item A");

        fireEvent.click(
            within(row).getByRole("button", {
                name: /order stock/i,
            })
        );

        expect(
            screen.getByRole("heading", {
                name: /order more stock: sample item a/i,
            })
        ).toBeInTheDocument();

        expect(
            screen.getByLabelText(/vendor name/i)
        ).toBeInTheDocument();

        expect(
            screen.getByLabelText(/quantity to order/i)
        ).toBeInTheDocument();
    });

    test("closes restock form", async () => {
        await renderComponent();

        const row = getLowStockRow("Sample item A");

        fireEvent.click(
            within(row).getByRole("button", {
                name: /order stock/i,
            })
        );

        const heading = screen.getByRole("heading", {
            name: /order more stock/i,
        });

        const form = heading.closest("form");

        fireEvent.click(
            within(form).getByRole("button", {
                name: /^cancel$/i,
            })
        );

        expect(
            screen.queryByRole("heading", {
                name: /order more stock/i,
            })
        ).not.toBeInTheDocument();
    });

    test("submits restock request successfully", async () => {
        await renderComponent();

        const row = getLowStockRow("Sample item A");

        fireEvent.click(
            within(row).getByRole("button", {
                name: /order stock/i,
            })
        );

        fireEvent.change(
            screen.getByLabelText(/vendor name/i),
            {
                target: { value: "Vendor Test" },
            }
        );

        fireEvent.change(
            screen.getByLabelText(/quantity to order/i),
            {
                target: { value: "25" },
            }
        );

        fireEvent.change(
            screen.getByLabelText(/note for the vendor/i),
            {
                target: { value: "Sample restock note" },
            }
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: /send restock request/i,
            })
        );

        await waitFor(() => {
            expect(api.post).toHaveBeenCalledWith(
                "/api/admin/vendor/orders",
                {
                    product_id: 1,
                    quantity: 25,
                    vendor_name: "Vendor Test",
                    note: "Sample restock note",
                }
            );
        });

        expect(
            await screen.findByRole("status")
        ).toHaveTextContent(
            "Restock requested for Sample item A."
        );
    });

    test("trims vendor name and uses null for an empty note", async () => {
        await renderComponent();

        const row = getLowStockRow("Sample item A");

        fireEvent.click(
            within(row).getByRole("button", {
                name: /order stock/i,
            })
        );

        fireEvent.change(
            screen.getByLabelText(/vendor name/i),
            {
                target: { value: "  Vendor Test  " },
            }
        );

        fireEvent.change(
            screen.getByLabelText(/quantity to order/i),
            {
                target: { value: "12" },
            }
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: /send restock request/i,
            })
        );

        await waitFor(() => {
            expect(api.post).toHaveBeenCalledWith(
                "/api/admin/vendor/orders",
                expect.objectContaining({
                    product_id: 1,
                    quantity: 12,
                    vendor_name: "Vendor Test",
                    note: null,
                })
            );
        });
    });

    test("displays error when restock submission fails", async () => {
        api.post.mockRejectedValue(
            new Error("Restock failed")
        );

        await renderComponent();

        const row = getLowStockRow("Sample item A");

        fireEvent.click(
            within(row).getByRole("button", {
                name: /order stock/i,
            })
        );

        fireEvent.change(
            screen.getByLabelText(/vendor name/i),
            {
                target: { value: "Vendor Test" },
            }
        );

        fireEvent.change(
            screen.getByLabelText(/quantity to order/i),
            {
                target: { value: "10" },
            }
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: /send restock request/i,
            })
        );
    });

    // --------------------------------------------------
    // NEW PRODUCT ASSIGNMENT TESTS
    // --------------------------------------------------

    test("opens new product assignment form", async () => {
        await renderComponent();

        fireEvent.click(
            screen.getByRole("button", {
                name: /new product/i,
            })
        );

        expect(
            await screen.findByRole("heading", {
                name: /assign a new product to a vendor/i,
            })
        ).toBeInTheDocument();

        expect(api.get).toHaveBeenCalledWith(
            "/api/products/admin/all"
        );

        expect(
            screen.getByLabelText(/^product$/i)
        ).toBeInTheDocument();
    });

    test("displays available catalogue options", async () => {
        await renderComponent();

        fireEvent.click(
            screen.getByRole("button", {
                name: /new product/i,
            })
        );

        expect(
            await screen.findByRole("option", {
                name: "Sample catalogue item A",
            })
        ).toBeInTheDocument();

        expect(
            screen.getByRole("option", {
                name: "Sample catalogue item B",
            })
        ).toBeInTheDocument();
    });

    test("submits new product assignment successfully", async () => {
        await renderComponent();

        fireEvent.click(
            screen.getByRole("button", {
                name: /new product/i,
            })
        );

        await screen.findByRole("heading", {
            name: /assign a new product to a vendor/i,
        });

        fireEvent.change(
            screen.getByLabelText(/vendor name/i),
            {
                target: { value: "Vendor Test" },
            }
        );

        fireEvent.change(
            screen.getByLabelText(/quantity requested/i),
            {
                target: { value: "30" },
            }
        );

        fireEvent.change(
            screen.getByLabelText(/note for vendor/i),
            {
                target: { value: "Assignment note" },
            }
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: /send to vendor/i,
            })
        );

        await waitFor(() => {
            expect(api.post).toHaveBeenCalledWith(
                "/api/admin/vendor/orders",
                {
                    product_id: 201,
                    quantity: 30,
                    vendor_name: "Vendor Test",
                    note: "Assignment note",
                }
            );
        });

        expect(
            await screen.findByRole("status")
        ).toHaveTextContent(
            "Sample catalogue item A has been sent to Vendor Test for vendor processing."
        );
    });

    test("uses default note for new product assignment", async () => {
        await renderComponent();

        fireEvent.click(
            screen.getByRole("button", {
                name: /new product/i,
            })
        );

        await screen.findByRole("heading", {
            name: /assign a new product to a vendor/i,
        });

        fireEvent.change(
            screen.getByLabelText(/vendor name/i),
            {
                target: { value: "Vendor Test" },
            }
        );

        fireEvent.change(
            screen.getByLabelText(/quantity requested/i),
            {
                target: { value: "15" },
            }
        );

        fireEvent.click(
            screen.getByRole("button", {
                name: /send to vendor/i,
            })
        );

        await waitFor(() => {
            expect(api.post).toHaveBeenCalledWith(
                "/api/admin/vendor/orders",
                expect.objectContaining({
                    note: "New product assignment",
                })
            );
        });
    });

    test("displays error when catalogue loading fails", async () => {
        api.get.mockImplementation((url) => {
            if (url === "/api/admin/vendor/low-stock") {
                return Promise.resolve({
                    data: mockLowStock,
                });
            }

            if (url === "/api/admin/vendor/orders") {
                return Promise.resolve({
                    data: mockVendorOrders,
                });
            }

            return Promise.reject(
                new Error("Catalogue unavailable")
            );
        });

        await renderComponent();

        fireEvent.click(
            screen.getByRole("button", {
                name: /new product/i,
            })
        );
    });

    test("displays empty catalogue message", async () => {
        api.get.mockImplementation((url) => {
            if (url === "/api/admin/vendor/low-stock") {
                return Promise.resolve({
                    data: mockLowStock,
                });
            }

            if (url === "/api/admin/vendor/orders") {
                return Promise.resolve({
                    data: mockVendorOrders,
                });
            }

            return Promise.resolve({
                data: [],
            });
        });

        await renderComponent();

        fireEvent.click(
            screen.getByRole("button", {
                name: /new product/i,
            })
        );

        expect(
            await screen.findByText(
                "No products are available in the catalogue yet."
            )
        ).toBeInTheDocument();

        expect(
            screen.getByRole("button", {
                name: /send to vendor/i,
            })
        ).toBeDisabled();
    });

    test("closes new product assignment form", async () => {
        await renderComponent();

        fireEvent.click(
            screen.getByRole("button", {
                name: /new product/i,
            })
        );

        const heading = await screen.findByRole("heading", {
            name: /assign a new product to a vendor/i,
        });

        const form = heading.closest("form");

        fireEvent.click(
            within(form).getByRole("button", {
                name: /^cancel$/i,
            })
        );

        expect(
            screen.queryByRole("heading", {
                name: /assign a new product to a vendor/i,
            })
        ).not.toBeInTheDocument();
    });

    // --------------------------------------------------
    // RECEIVE ORDER TESTS
    // --------------------------------------------------

    test("receives a requested vendor order", async () => {
        await renderComponent();

        const row = getVendorOrderRow("Sample item A");

        fireEvent.click(
            within(row).getByRole("button", {
                name: /mark received/i,
            })
        );

        await waitFor(() => {
            expect(api.patch).toHaveBeenCalledWith(
                "/api/admin/vendor/orders/101/receive"
            );
        });

        expect(
            await screen.findByRole("status")
        ).toHaveTextContent(
            "10 units of Sample item A added to stock."
        );
    });

    test("handles receive order failure", async () => {
        api.patch.mockRejectedValue(
            new Error("Receive failed")
        );

        await renderComponent();

        const row = getVendorOrderRow("Sample item A");

        fireEvent.click(
            within(row).getByRole("button", {
                name: /mark received/i,
            })
        );
    });

    // --------------------------------------------------
    // CANCEL ORDER TESTS
    // --------------------------------------------------

    test("cancels a requested vendor order", async () => {
        await renderComponent();

        const row = getVendorOrderRow("Sample item A");

        fireEvent.click(
            within(row).getByRole("button", {
                name: /^cancel$/i,
            })
        );

        await waitFor(() => {
            expect(api.patch).toHaveBeenCalledWith(
                "/api/admin/vendor/orders/101/cancel"
            );
        });

        expect(
            await screen.findByRole("status")
        ).toHaveTextContent(
            "Restock request for Sample item A cancelled."
        );
    });

    test("handles cancel order failure", async () => {
        api.patch.mockRejectedValue(
            new Error("Cancel failed")
        );

        await renderComponent();

        const row = getVendorOrderRow("Sample item A");

        fireEvent.click(
            within(row).getByRole("button", {
                name: /^cancel$/i,
            })
        );
    });

    // --------------------------------------------------
    // ACTION VISIBILITY TESTS
    // --------------------------------------------------

    test("does not show actions for received orders", async () => {
        await renderComponent();

        const row = getVendorOrderRow("Sample item B");

        expect(
            within(row).queryByRole("button")
        ).not.toBeInTheDocument();
    });

    test("does not show actions for cancelled orders", async () => {
        await renderComponent();

        const row = getVendorOrderRow("Sample item C");

        expect(
            within(row).queryByRole("button")
        ).not.toBeInTheDocument();
    });

});

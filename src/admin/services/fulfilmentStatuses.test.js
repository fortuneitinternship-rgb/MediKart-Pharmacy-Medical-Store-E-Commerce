import {
    FULFILMENT_STATUSES,
    ADMIN_NEXT_STATUSES,
    PARTNER_STATUSES,
    statusClassName,
} from "./fulfilmentStatuses";

describe("Fulfilment Workflow", () => {

    describe("FULFILMENT_STATUSES", () => {
        test("contains all expected delivery statuses", () => {
            expect(FULFILMENT_STATUSES).toEqual([
                "Order Placed",
                "Order Confirmed",
                "Packed",
                "Shipped",
                "Out for Delivery",
                "Delivery Failed",
                "Delivered",
                "Cancelled",
                "Returned",
            ]);
        });

        test("contains exactly 9 statuses", () => {
            expect(FULFILMENT_STATUSES).toHaveLength(9);
        });

        test("contains no duplicate statuses", () => {
            expect(new Set(FULFILMENT_STATUSES).size).toBe(
                FULFILMENT_STATUSES.length
            );
        });

        test("contains only non-empty strings", () => {
            FULFILMENT_STATUSES.forEach((status) => {
                expect(typeof status).toBe("string");
                expect(status.trim()).not.toBe("");
            });
        });
    });

    describe("ADMIN_NEXT_STATUSES", () => {
        test("allows Order Placed to move to Order Confirmed or Cancelled", () => {
            expect(ADMIN_NEXT_STATUSES["Order Placed"]).toEqual([
                "Order Confirmed",
                "Cancelled",
            ]);
        });

        test("allows Order Confirmed to move to Packed or Cancelled", () => {
            expect(ADMIN_NEXT_STATUSES["Order Confirmed"]).toEqual([
                "Packed",
                "Cancelled",
            ]);
        });

        test("allows Packed to move to Shipped or Cancelled", () => {
            expect(ADMIN_NEXT_STATUSES.Packed).toEqual([
                "Shipped",
                "Cancelled",
            ]);
        });

        test("allows Shipped to move to Out for Delivery or Delivery Failed", () => {
            expect(ADMIN_NEXT_STATUSES.Shipped).toEqual([
                "Out for Delivery",
                "Delivery Failed",
            ]);
        });

        test("allows Out for Delivery to move to Delivered or Delivery Failed", () => {
            expect(ADMIN_NEXT_STATUSES["Out for Delivery"]).toEqual([
                "Delivered",
                "Delivery Failed",
            ]);
        });

        test("allows Delivery Failed to move to Out for Delivery or Cancelled", () => {
            expect(ADMIN_NEXT_STATUSES["Delivery Failed"]).toEqual([
                "Out for Delivery",
                "Cancelled",
            ]);
        });

        test("allows Delivered to move to Returned", () => {
            expect(ADMIN_NEXT_STATUSES.Delivered).toEqual([
                "Returned",
            ]);
        });

        test("does not allow transitions from Returned", () => {
            expect(ADMIN_NEXT_STATUSES.Returned).toEqual([]);
        });

        test("does not allow transitions from Cancelled", () => {
            expect(ADMIN_NEXT_STATUSES.Cancelled).toEqual([]);
        });

        test("defines a transition list for every fulfilment status", () => {
            FULFILMENT_STATUSES.forEach((status) => {
                expect(
                    Object.prototype.hasOwnProperty.call(
                        ADMIN_NEXT_STATUSES,
                        status
                    )
                ).toBe(true);

                expect(Array.isArray(ADMIN_NEXT_STATUSES[status])).toBe(true);
            });
        });

        test("contains only valid destination statuses", () => {
            Object.values(ADMIN_NEXT_STATUSES).forEach((nextStatuses) => {
                nextStatuses.forEach((status) => {
                    expect(FULFILMENT_STATUSES).toContain(status);
                });
            });
        });
    });

    describe("PARTNER_STATUSES", () => {
        test("contains exactly the three permitted partner statuses", () => {
            expect(PARTNER_STATUSES).toEqual([
                "Shipped",
                "Out for Delivery",
                "Delivery Failed",
            ]);
        });

        test("contains exactly 3 statuses", () => {
            expect(PARTNER_STATUSES).toHaveLength(3);
        });

        test("contains only valid fulfilment statuses", () => {
            PARTNER_STATUSES.forEach((status) => {
                expect(FULFILMENT_STATUSES).toContain(status);
            });
        });

        test("does not include admin-only statuses", () => {
            expect(PARTNER_STATUSES).not.toContain("Order Placed");
            expect(PARTNER_STATUSES).not.toContain("Order Confirmed");
            expect(PARTNER_STATUSES).not.toContain("Packed");
            expect(PARTNER_STATUSES).not.toContain("Delivered");
            expect(PARTNER_STATUSES).not.toContain("Cancelled");
            expect(PARTNER_STATUSES).not.toContain("Returned");
        });
    });

    describe("statusClassName", () => {
        test("converts a status to lowercase and replaces spaces with hyphens", () => {
            expect(statusClassName("Order Placed")).toBe("order-placed");
        });

        test("handles Out for Delivery", () => {
            expect(statusClassName("Out for Delivery")).toBe(
                "out-for-delivery"
            );
        });

        test("handles Delivery Failed", () => {
            expect(statusClassName("Delivery Failed")).toBe(
                "delivery-failed"
            );
        });

        test("handles Delivered", () => {
            expect(statusClassName("Delivered")).toBe("delivered");
        });

        test("handles Cancelled", () => {
            expect(statusClassName("Cancelled")).toBe("cancelled");
        });

        test("returns an empty string for an empty status", () => {
            expect(statusClassName("")).toBe("");
        });

        test("returns an empty string for null", () => {
            expect(statusClassName(null)).toBe("");
        });

        test("returns an empty string for undefined", () => {
            expect(statusClassName(undefined)).toBe("");
        });

        test("converts non-string values to strings", () => {
            expect(statusClassName(123)).toBe("123");
        });
    });
});

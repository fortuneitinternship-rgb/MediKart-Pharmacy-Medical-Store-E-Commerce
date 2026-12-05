import {
    ADMIN_NEXT_STATUSES,
    FULFILMENT_STATUSES,
    PARTNER_STATUSES,
    statusClassName,
} from "./fulfilmentStatuses";

test("workflow uses the six delivery steps plus delivered and cancelled", () => {
    expect(FULFILMENT_STATUSES).toEqual([
        "Order Placed",
        "Order Confirmed",
        "Packed",
        "Shipped",
        "Out for Delivery",
        "Delivery Failed",
        "Delivered",
        "Cancelled",
    ]);
});

test("delivery partners can only set shipped, out for delivery and delivery failed", () => {
    expect(PARTNER_STATUSES).toEqual(["Shipped", "Out for Delivery", "Delivery Failed"]);
});

test("admin cannot skip steps and terminal statuses have no next step", () => {
    expect(ADMIN_NEXT_STATUSES["Order Placed"]).not.toContain("Packed");
    expect(ADMIN_NEXT_STATUSES.Delivered).toEqual([]);
    expect(ADMIN_NEXT_STATUSES.Cancelled).toEqual([]);
});

test("status class names are css-safe", () => {
    expect(statusClassName("Out for Delivery")).toBe("out-for-delivery");
});

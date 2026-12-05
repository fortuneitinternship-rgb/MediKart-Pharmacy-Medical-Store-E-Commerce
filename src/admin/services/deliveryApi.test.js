import api from "../../services/api";
import { deliveryApi } from "./deliveryApi";

jest.mock("../../services/api", () => ({
    __esModule: true,
    default: { get: jest.fn(), post: jest.fn(), patch: jest.fn() },
    getApiErrorMessage: jest.fn(),
}));

beforeEach(() => jest.clearAllMocks());

test("lists deliveries with search and status filters on the admin endpoint", async () => {
    api.get.mockResolvedValue({ data: [] });
    await deliveryApi.getAll("MK-1", "Packed");
    expect(api.get).toHaveBeenCalledWith("/api/admin/deliveries/", {
        params: { search: "MK-1", status: "Packed" },
    });
});

test("updates a delivery status with a PATCH to the admin delivery", async () => {
    api.patch.mockResolvedValue({ data: { status: "Packed" } });
    await deliveryApi.update(5, { status: "Packed" });
    expect(api.patch).toHaveBeenCalledWith("/api/admin/deliveries/5", { status: "Packed" });
});

test("loads delivery stats", async () => {
    api.get.mockResolvedValue({ data: { total: 3 } });
    await expect(deliveryApi.getStats()).resolves.toEqual({ total: 3 });
    expect(api.get).toHaveBeenCalledWith("/api/admin/deliveries/stats");
});

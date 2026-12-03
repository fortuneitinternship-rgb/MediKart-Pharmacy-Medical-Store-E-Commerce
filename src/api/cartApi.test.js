import api, { getStoredAccessToken } from "../services/api";
import { addProductToCart } from "./cartApi";

jest.mock("../services/api", () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
  },
  clearAuthSession: jest.fn(),
  getStoredAccessToken: jest.fn(),
}));

const serverProduct = {
  id: 420,
  name: "Paracetamol 500mg Tablets",
  category: "Medicines",
  is_active: true,
};

const mockResponse = (data = {}) => ({
  ok: true,
  status: 200,
  text: async () => JSON.stringify(data),
});

describe("authenticated cart product matching", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("access_token", "test-token");
    jest.clearAllMocks();
    getStoredAccessToken.mockReturnValue("test-token");
    global.fetch = jest.fn().mockResolvedValue(mockResponse({
      product_id: serverProduct.id,
    }));
    api.get.mockResolvedValue({
      data: [serverProduct],
    });
  });

  test("uses the backend ID when a storefront product has a stale ID", async () => {
    await addProductToCart({
      id: 9001,
      name: "Paracetamol 500mg Tablets",
      category: "Medicines",
    });

    expect(api.get).toHaveBeenCalledWith("/api/products", {
      params: { limit: 1000 },
    });
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/cart$/),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          product_id: serverProduct.id,
          quantity: 1,
        }),
      })
    );
  });

  test("does not mistake another product with the same storefront ID", async () => {
    api.get.mockResolvedValue({
      data: [
        { id: 9001, name: "Different Product", category: "Medicines" },
        serverProduct,
      ],
    });

    await addProductToCart({
      id: 9001,
      name: "Paracetamol 500mg Tablets",
      category: "Medicines",
    });

    const requestBody = JSON.parse(global.fetch.mock.calls[0][1].body);
    expect(requestBody.product_id).toBe(serverProduct.id);
  });

  test("matches duplicate names by category", async () => {
    api.get.mockResolvedValue({
      data: [
        { id: 421, name: serverProduct.name, category: "Devices" },
        serverProduct,
      ],
    });

    await addProductToCart({
      id: 9001,
      name: serverProduct.name,
      category: "Medicines",
    });

    const requestBody = JSON.parse(global.fetch.mock.calls[0][1].body);
    expect(requestBody.product_id).toBe(serverProduct.id);
  });

  test("shows a clear error if the product is absent from the backend", async () => {
    api.get.mockResolvedValue({ data: [] });

    await expect(
      addProductToCart({
        id: 9001,
        name: "Unavailable Product",
        category: "Medicines",
      })
    ).rejects.toThrow("Unavailable Product is not available in the store.");
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test("maps saved guest-cart IDs before importing after login", async () => {
    localStorage.setItem(
      "cart",
      JSON.stringify([
        {
          id: 9001,
          product_id: 9001,
          name: serverProduct.name,
          category: serverProduct.category,
          quantity: 2,
        },
      ])
    );
    global.fetch
      .mockResolvedValueOnce(mockResponse({ imported: 1 }))
      .mockResolvedValueOnce(mockResponse({ product_id: serverProduct.id }));

    await addProductToCart({
      id: 9001,
      name: serverProduct.name,
      category: serverProduct.category,
    });

    const importRequest = global.fetch.mock.calls[0][1];
    expect(importRequest.body).toEqual(
      expect.stringContaining(
        JSON.stringify({
          product_id: serverProduct.id,
          quantity: 2,
        })
      )
    );
    const addRequest = JSON.parse(global.fetch.mock.calls[1][1].body);
    expect(addRequest.product_id).toBe(serverProduct.id);
    expect(localStorage.getItem("cart")).toBe("[]");
  });
});

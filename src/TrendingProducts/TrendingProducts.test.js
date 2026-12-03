import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter } from "react-router-dom";
import TrendingProducts from "./TrendingProducts";
import { getTrendingProducts } from "../api/productApi";
import { addProductToCart } from "../api/cartApi";
import { toast } from "react-toastify";

jest.mock("../api/productApi", () => ({ getTrendingProducts: jest.fn() }));
jest.mock("../api/cartApi", () => ({ addProductToCart: jest.fn() }));
jest.mock("react-toastify", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
const trendingProducts = [
  { id: 350, name: "Dolo 650 Tablet", category: "Medicines", image: "a.png", price: 35, rating: 4.8 },
  { id: 354, name: "Amoxycillin 500mg", category: "Medicines", image: "b.png", price: 95, rating: 4.5 },
  { id: 144, name: "Colgate Toothpaste", category: "Personal Care", image: "c.png", price: 110, rating: 4.8 },
  { id: 148, name: "Listerine Mouthwash", category: "Personal Care", image: "d.png", price: 260, rating: 4.8 },
];
jest.mock("../utils/productImage", () => ({
  getProductImage: () => "/product.png",
  handleProductImageError: jest.fn(),
}));

const renderComponent = () => render(<MemoryRouter><TrendingProducts /></MemoryRouter>);

describe("TrendingProducts", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    addProductToCart.mockResolvedValue({});
    getTrendingProducts.mockResolvedValue(trendingProducts);
  });

  test("renders trending products returned by the database API", async () => {
    renderComponent();
    expect(screen.getByRole("heading", { name: "Trending Products" })).toBeInTheDocument();
    expect(await screen.findAllByRole("img")).toHaveLength(4);
    expect(screen.getAllByRole("link", { name: "View Details" })).toHaveLength(4);
    expect(screen.getByText("Dolo 650 Tablet")).toBeInTheDocument();
    expect(screen.getByText("Listerine Mouthwash")).toBeInTheDocument();
    expect(getTrendingProducts).toHaveBeenCalledTimes(1);
  });

  test("links each trending product to its matching detail page", async () => {
    renderComponent();
    await screen.findByText("Dolo 650 Tablet");
    const links = screen.getAllByRole("link", { name: "View Details" });
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/product/350", "/product/354", "/product/144", "/product/148",
    ]);
  });

  test("adds the selected trending product to cart", async () => {
    renderComponent();
    await screen.findByText("Dolo 650 Tablet");
    fireEvent.click(screen.getAllByRole("button", { name: "Add to Cart" })[1]);
    await waitFor(() => expect(addProductToCart).toHaveBeenCalledWith(
      expect.objectContaining({ id: 354, name: "Amoxycillin 500mg" })
    ));
    expect(toast.success).toHaveBeenCalledWith("Amoxycillin 500mg added to cart!");
  });

  test("shows an error if adding to cart fails", async () => {
    addProductToCart.mockRejectedValueOnce(new Error("Cart operation failed"));
    renderComponent();
    await screen.findByText("Dolo 650 Tablet");
    fireEvent.click(screen.getAllByRole("button", { name: "Add to Cart" })[0]);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Cart operation failed"));
  });
});

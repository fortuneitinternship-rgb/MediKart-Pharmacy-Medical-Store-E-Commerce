
import React from "react";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import ShopByCategory from "./ShopByCategory";
import api from "../../services/api";

// Mock API
jest.mock("../../services/api", () => ({
  get: jest.fn(),
}));

// Mock CSS
jest.mock("./ShopByCategory.css", () => ({}));

// Mock category images
jest.mock("../../assets/categories/medicines.jpg", () => "medicines.jpg");
jest.mock("../../assets/categories/healthcare.png", () => "healthcare.png");
jest.mock("../../assets/categories/vitamins.png", () => "vitamins.png");
jest.mock("../../assets/categories/personalcare.png", () => "personalcare.png");
jest.mock("../../assets/categories/babycare.png", () => "babycare.png");
jest.mock("../../assets/categories/medicaldevices.png", () => "medicaldevices.png");
jest.mock("../../assets/categories/eye-care.png", () => "eye-care.png");
jest.mock("../../assets/categories/premium-healthcare.png", () => "premium-healthcare.png");
jest.mock("../../assets/categories/hair-care.png", () => "hair-care.png");
jest.mock("../../assets/categories/womencare.png", () => "womencare.png");

// Mock React Router
jest.mock("react-router-dom", () => ({
  Link: ({ to, children, ...props }) => (
    <a href={to} {...props}>{children}</a>
  ),
}));

describe("ShopByCategory Component", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("renders Shop by Category heading", async () => {
    api.get.mockResolvedValue({ data: [] });

    render(<ShopByCategory />);

    expect(
      screen.getByRole("heading", { name: /shop by category/i })
    ).toBeInTheDocument();
  });

  test("renders View All link", async () => {
    api.get.mockResolvedValue({ data: [] });

    render(<ShopByCategory />);

    expect(
      screen.getByRole("link", { name: /view all/i })
    ).toHaveAttribute("href", "/categories");
  });

  test("calls categories API with default placement", async () => {
    api.get.mockResolvedValue({ data: [] });

    render(<ShopByCategory />);

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith("/api/categories", {
        params: { placement: "shop" },
      });
    });
  });

  test("displays categories returned by API", async () => {
    api.get.mockResolvedValue({
      data: [
        { id: 1, name: "Medicines", is_active: true },
        { id: 2, name: "Healthcare", is_active: true },
      ],
    });

    render(<ShopByCategory />);

    expect(await screen.findByText("Medicines")).toBeInTheDocument();
    expect(screen.getByText("Healthcare")).toBeInTheDocument();
  });

  test("does not display inactive categories", async () => {
    api.get.mockResolvedValue({
      data: [
        { id: 1, name: "Medicines", is_active: true },
        { id: 2, name: "Healthcare", is_active: false },
      ],
    });

    render(<ShopByCategory />);

    expect(await screen.findByText("Medicines")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.queryByText("Healthcare")).not.toBeInTheDocument();
    });
  });

  test("generates correct category navigation URL", async () => {
    api.get.mockResolvedValue({
      data: [
        { id: 1, name: "Personal Care", is_active: true },
      ],
    });

    render(<ShopByCategory />);

    const category = await screen.findByRole("link", {
      name: /personal care/i,
    });

    expect(category).toHaveAttribute("href", "/shop/personal-care");
  });

  test("uses fallback image when category image is missing", async () => {
    api.get.mockResolvedValue({
      data: [
        { id: 1, name: "Medicines", is_active: true },
      ],
    });

    render(<ShopByCategory />);

    const image = await screen.findByAltText("Medicines");

    expect(image).toHaveAttribute("src", "medicines.jpg");
  });

  test("displays empty message when no categories are available", async () => {
    api.get.mockResolvedValue({ data: [] });

    render(<ShopByCategory />);

    expect(
      await screen.findByText("No categories are available right now.")
    ).toBeInTheDocument();
  });

  test("handles API errors without crashing", async () => {
    api.get.mockRejectedValue(new Error("API Error"));

    render(<ShopByCategory />);

    expect(
      await screen.findByText("No categories are available right now.")
    ).toBeInTheDocument();
  });

  test("supports custom placement", async () => {
    api.get.mockResolvedValue({ data: [] });

    render(<ShopByCategory placement="home" />);

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith("/api/categories", {
        params: { placement: "home" },
      });
    });
  });

  test("refreshes categories when categoriesUpdated event fires", async () => {
    api.get
      .mockResolvedValueOnce({
        data: [{ id: 1, name: "Medicines", is_active: true }],
      })
      .mockResolvedValueOnce({
        data: [{ id: 2, name: "Healthcare", is_active: true }],
      });

    render(<ShopByCategory />);

    expect(await screen.findByText("Medicines")).toBeInTheDocument();

    fireEvent(window, new Event("categoriesUpdated"));

    expect(await screen.findByText("Healthcare")).toBeInTheDocument();

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledTimes(2);
    });
  });

  test("renders categories with active status missing", async () => {
    api.get.mockResolvedValue({
      data: [{ id: 1, name: "Medicines" }],
    });

    render(<ShopByCategory />);

    expect(await screen.findByText("Medicines")).toBeInTheDocument();
  });
});

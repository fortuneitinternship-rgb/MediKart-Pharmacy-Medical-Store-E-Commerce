import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SearchBar from "./SearchBar";
import { getProducts } from "../../api/productApi";

jest.mock("../../api/productApi", () => ({ getProducts: jest.fn() }));

const catalogProducts = [
  {
    id: 1,
    name: "Paracetamol",
    price: 99,
    image: "/test-image.png",
  },
  {
    id: 2,
    name: "Dolo 650",
    price: 120,
    image: "/test-image.png",
  },
  {
    id: 3,
    name: "Vitamin D Capsules",
    price: 399,
    image: "/test-image.png",
  },
];

describe("SearchBar Component", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getProducts.mockResolvedValue(catalogProducts);
  });

  test("renders search input", () => {
    render(
      <MemoryRouter>
        <SearchBar />
      </MemoryRouter>
    );

    expect(
      screen.getByPlaceholderText("Search Medicines...")
    ).toBeInTheDocument();
  });

  test("allows user to type in search box", () => {
    render(
      <MemoryRouter>
        <SearchBar />
      </MemoryRouter>
    );

    const input = screen.getByPlaceholderText(
      "Search Medicines..."
    );

    fireEvent.change(input, {
      target: { value: "Paracetamol" },
    });

    expect(input).toHaveValue("Paracetamol");
  });

  test("shows matching products from the storefront API", async () => {
    render(
      <MemoryRouter>
        <SearchBar />
      </MemoryRouter>
    );

    const input = screen.getByPlaceholderText(
      "Search Medicines..."
    );

    fireEvent.change(input, {
      target: { value: "Paracetamol" },
    });

    expect(await screen.findByText("Paracetamol")).toBeInTheDocument();

    expect(
      screen.getByText("₹99")
    ).toBeInTheDocument();
    expect(getProducts).toHaveBeenCalledTimes(1);
  });

  test("shows multiple matching products", async () => {
    render(
      <MemoryRouter>
        <SearchBar />
      </MemoryRouter>
    );

    const input = screen.getByPlaceholderText(
      "Search Medicines..."
    );

    fireEvent.change(input, {
      target: { value: "Dolo" },
    });

    expect(await screen.findByText("Dolo 650")).toBeInTheDocument();

    expect(
      screen.getByText("₹120")
    ).toBeInTheDocument();
  });

  test("shows no products found for invalid search", async () => {
    render(
      <MemoryRouter>
        <SearchBar />
      </MemoryRouter>
    );

    const input = screen.getByPlaceholderText(
      "Search Medicines..."
    );

    fireEvent.change(input, {
      target: { value: "xyz123" },
    });

    expect(await screen.findByText("No products found")).toBeInTheDocument();
  });

  test("search is case insensitive", async () => {
    render(
      <MemoryRouter>
        <SearchBar />
      </MemoryRouter>
    );

    const input = screen.getByPlaceholderText(
      "Search Medicines..."
    );

    fireEvent.change(input, {
      target: { value: "paracetamol" },
    });

    expect(await screen.findByText("Paracetamol")).toBeInTheDocument();
  });

  test("clear button clears the search", async () => {
    render(
      <MemoryRouter>
        <SearchBar />
      </MemoryRouter>
    );

    const input = screen.getByPlaceholderText(
      "Search Medicines..."
    );

    fireEvent.change(input, {
      target: { value: "Paracetamol" },
    });

    expect(input).toHaveValue("Paracetamol");
    expect(await screen.findByText("Paracetamol")).toBeInTheDocument();

    const clearButton = document.querySelector(
      ".search-close-icon"
    );

    expect(clearButton).toBeInTheDocument();

    fireEvent.click(clearButton);

    expect(input).toHaveValue("");

    expect(
      screen.queryByText("Paracetamol")
    ).not.toBeInTheDocument();
  });

  test("product link uses the ID returned by the storefront API", async () => {
    render(
      <MemoryRouter>
        <SearchBar />
      </MemoryRouter>
    );

    const input = screen.getByPlaceholderText(
      "Search Medicines..."
    );

    fireEvent.change(input, {
      target: { value: "Paracetamol" },
    });

    const productLink = await screen.findByRole("link", {
      name: /Paracetamol/i,
    });

    expect(productLink).toHaveAttribute(
      "href",
      "/product/1"
    );
  });

  test("shows an explicit message when the storefront catalog cannot be loaded", async () => {
    getProducts.mockRejectedValueOnce(new Error("API unavailable"));
    render(
      <MemoryRouter>
        <SearchBar />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByPlaceholderText("Search Medicines..."), {
      target: { value: "Dolo" },
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Products could not be loaded."
    );
  });
});
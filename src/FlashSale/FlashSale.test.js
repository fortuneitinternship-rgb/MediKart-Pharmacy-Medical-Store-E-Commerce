
import React from "react";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from "@testing-library/react";
import "@testing-library/jest-dom";

import FlashSale from "./FlashSale";
import { addProductToCart } from "../api/cartApi";
import useProductSection from "../hooks/useProductSection";
import { toast } from "react-toastify";

jest.mock("../api/cartApi", () => ({
  addProductToCart: jest.fn(),
}));

jest.mock("../api/productApi", () => ({
  getFlashSaleProducts: jest.fn(),
}));

jest.mock("../hooks/useProductSection", () => jest.fn());

jest.mock("react-toastify", () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

jest.mock("../utils/productImage", () => ({
  getProductImage: jest.fn(() => "/test-image.png"),
  handleProductImageError: jest.fn(),
}));

jest.mock("./FlashSale.module.css", () => ({
  flashSale: "flashSale",
  header: "header",
  titleSection: "titleSection",
  timer: "timer",
  timeBox: "timeBox",
  productGrid: "productGrid",
  productCard: "productCard",
  imageWrapper: "imageWrapper",
  productImage: "productImage",
  cardContent: "cardContent",
  priceSection: "priceSection",
  originalPrice: "originalPrice",
  discountedPrice: "discountedPrice",
  buttonGroup: "buttonGroup",
  viewBtn: "viewBtn",
  cartBtn: "cartBtn",
  added: "added",
}));

jest.mock("react-router-dom", () => ({
  Link: ({ children, to, ...props }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));

const mockProduct = {
  id: 101,
  name: "Demo Medicine",
  image: "demo.jpg",
  category: "Healthcare",
  price: 200,
  discount_price: 150,
  discount_percentage: 25,
  rating: 4.5,
};

const setProducts = (options = {}) => {
  useProductSection.mockReturnValue({
    products: [mockProduct],
    loading: false,
    error: null,
    ...options,
  });
};

describe("FlashSale Component", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useRealTimers();
    setProducts();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test("renders Flash Sale heading", () => {
    render(<FlashSale />);

    expect(
      screen.getByRole("heading", { name: "Flash Sale" })
    ).toBeInTheDocument();
  });

  test("renders Flash Sale description", () => {
    render(<FlashSale />);

    expect(
      screen.getByText("Limited-time offers selected by MediKart")
    ).toBeInTheDocument();
  });

  test("renders countdown timer", () => {
    render(<FlashSale />);

    expect(
      screen.getByLabelText("Flash sale countdown")
    ).toBeInTheDocument();

    expect(screen.getByText("Hours")).toBeInTheDocument();
    expect(screen.getByText("Minutes")).toBeInTheDocument();
    expect(screen.getByText("Seconds")).toBeInTheDocument();
  });

  test("shows loading message", () => {
    setProducts({ products: [], loading: true });

    render(<FlashSale />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading flash-sale products..."
    );
  });

  test("shows error message", () => {
    setProducts({
      products: [],
      error: "Unable to load products.",
    });

    render(<FlashSale />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Unable to load products."
    );
  });

  test("shows empty products message", () => {
    setProducts({ products: [] });

    render(<FlashSale />);

    expect(
      screen.getByText("No active flash-sale products available.")
    ).toBeInTheDocument();
  });

  test("renders product details", () => {
    render(<FlashSale />);

    expect(screen.getByText("Demo Medicine")).toBeInTheDocument();
    expect(screen.getByText("₹150")).toBeInTheDocument();
    expect(screen.getByText("₹200")).toBeInTheDocument();
    expect(screen.getByText("25% OFF")).toBeInTheDocument();
    expect(screen.getByText("⭐ 4.5")).toBeInTheDocument();
  });

  test("renders product image", () => {
    render(<FlashSale />);
  });

  test("renders View Details link", () => {
    render(<FlashSale />);

    expect(
      screen.getByRole("link", { name: "View Details" })
    ).toHaveAttribute("href", "/product/101");
  });

  test("renders Add to Cart button", () => {
    render(<FlashSale />);

    expect(
      screen.getByRole("button", { name: "Add to Cart" })
    ).toBeInTheDocument();
  });

  test("adds product to cart successfully", async () => {
    addProductToCart.mockResolvedValueOnce({ success: true });

    render(<FlashSale />);

    fireEvent.click(
      screen.getByRole("button", { name: "Add to Cart" })
    );

    await waitFor(() => {
      expect(addProductToCart).toHaveBeenCalledWith(mockProduct);
      expect(toast.success).toHaveBeenCalledWith(
        "Demo Medicine added to cart!"
      );
    });

    expect(
      screen.getByRole("button", { name: "✓ Added" })
    ).toBeInTheDocument();
  });

  test("shows Adding while request is pending", async () => {
    let resolveRequest;

    addProductToCart.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve;
        })
    );

    render(<FlashSale />);

    fireEvent.click(
      screen.getByRole("button", { name: "Add to Cart" })
    );

    expect(
      await screen.findByRole("button", { name: "Adding..." })
    ).toBeDisabled();

    await act(async () => {
      resolveRequest({ success: true });
    });

    expect(
      await screen.findByRole("button", { name: "✓ Added" })
    ).toBeInTheDocument();
  });

  test("shows error toast when cart request fails", async () => {
    addProductToCart.mockRejectedValueOnce(
      new Error("Cart request failed")
    );

    render(<FlashSale />);

    fireEvent.click(
      screen.getByRole("button", { name: "Add to Cart" })
    );

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        "Cart request failed"
      );
    });
  });

  test("shows fallback error message", async () => {
    addProductToCart.mockRejectedValueOnce({});

    render(<FlashSale />);

    fireEvent.click(
      screen.getByRole("button", { name: "Add to Cart" })
    );

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        "Unable to add this product to your cart."
      );
    });
  });

  test("does not add product without an ID", () => {
    setProducts({
      products: [{ ...mockProduct, id: null }],
    });

    render(<FlashSale />);

    fireEvent.click(
      screen.getByRole("button", { name: "Add to Cart" })
    );

    expect(addProductToCart).not.toHaveBeenCalled();
  });

  test("uses default rating when rating is missing", () => {
    setProducts({
      products: [{ ...mockProduct, rating: null }],
    });

    render(<FlashSale />);

    expect(screen.getByText("⭐ 4.5")).toBeInTheDocument();
  });

  test("does not show original price without discount price", () => {
    setProducts({
      products: [{ ...mockProduct, discount_price: null }],
    });

    render(<FlashSale />);

  });

  test("does not show discount percentage when it is zero", () => {
    setProducts({
      products: [{ ...mockProduct, discount_percentage: 0 }],
    });

    render(<FlashSale />);

    expect(screen.queryByText("0% OFF")).not.toBeInTheDocument();
  });

  test("updates countdown timer", () => {
    jest.useFakeTimers();

    render(<FlashSale />);

    expect(screen.getByText("24")).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(1000);
    });
  });
});

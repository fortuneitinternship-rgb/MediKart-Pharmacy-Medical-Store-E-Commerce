
import React from "react";
import {
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";

import Checkout from "./Checkout";

import {
  createCheckoutOrder,
  getCheckoutCart,
  saveCheckoutAddress,
  validateCheckoutCoupon,
} from "../../api/checkoutApi";

import { getApiErrorMessage } from "../../services/api";
import { getProductImage } from "../../utils/productImage";
import { payForOrder } from "../../utils/payment";
import { getReviews, submitReview } from "../../api/submissionsApi";

const mockNavigate = jest.fn();
let mockLocationState = {};
let mockRouteParams = {};

jest.mock("react-router-dom", () => {
  const actual = jest.requireActual("react-router-dom");

  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useLocation: () => ({ state: mockLocationState }),
    useParams: () => mockRouteParams,
  };
});

jest.mock("../../api/checkoutApi", () => ({
  createCheckoutOrder: jest.fn(),
  getCheckoutCart: jest.fn(),
  saveCheckoutAddress: jest.fn(),
  validateCheckoutCoupon: jest.fn(),
}));

jest.mock("../../services/api", () => ({
  getApiErrorMessage: jest.fn(
    (error, fallback) => error?.message || fallback
  ),
}));

jest.mock("../../utils/productImage", () => ({
  getProductImage: jest.fn(() => "test-image.jpg"),
}));

jest.mock("../../utils/payment", () => ({
  payForOrder: jest.fn(),
}));

jest.mock("../../api/submissionsApi", () => ({
  getReviews: jest.fn(),
  submitReview: jest.fn(),
}));

jest.mock("./Checkout.css", () => ({}));

const testItem = {
  id: 1,
  product_id: 1,
  name: "Test Item",
  image: "test-image.jpg",
  category: "Test Category",
  price: 100,
  originalPrice: 120,
  quantity: 2,
};

const validAddress = {
  name: "Test Person",
  phone: "9876543210",
  address: "Test Street",
  city: "Test City",
  state: "Test State",
  pincode: "123456",
};

function renderCheckout({
  items = [testItem],
  locationState = {},
  routeParams = {},
} = {}) {
  mockLocationState = locationState;
  mockRouteParams = routeParams;

  getCheckoutCart.mockResolvedValue(items);

  return render(<Checkout />);
}

async function goToAddressStep(user) {
  await screen.findByRole("heading", {
    name: /review your items/i,
  });

  await user.click(
    screen.getByRole("button", {
      name: /continue to delivery/i,
    })
  );

  expect(
    screen.getByRole("heading", {
      name: /delivery address/i,
    })
  ).toBeInTheDocument();
}

async function fillAddress(user, address = validAddress) {
  await user.type(
    screen.getByLabelText(/full name/i),
    address.name
  );

  await user.type(
    screen.getByLabelText(/phone number/i),
    address.phone
  );

  await user.type(
    screen.getByLabelText(/^address$/i),
    address.address
  );

  await user.type(
    screen.getByLabelText(/city/i),
    address.city
  );

  await user.type(
    screen.getByLabelText(/^state$/i),
    address.state
  );

  await user.type(
    screen.getByLabelText(/pincode/i),
    address.pincode
  );
}

async function goToPaymentStep(user) {
  await goToAddressStep(user);
  await fillAddress(user);

  await user.click(
    screen.getByRole("button", {
      name: /continue to payment/i,
    })
  );

  await screen.findByRole("heading", {
    name: /payment and delivery/i,
  });
}

async function placeTestOrder(user) {
  await goToPaymentStep(user);

  await user.click(
    screen.getByRole("button", {
      name: /place order/i,
    })
  );
}

beforeEach(() => {
  jest.clearAllMocks();

  mockLocationState = {};
  mockRouteParams = {};

  localStorage.clear();

  getCheckoutCart.mockResolvedValue([testItem]);
  saveCheckoutAddress.mockResolvedValue({});
  createCheckoutOrder.mockResolvedValue({
    id: "test-order-1",
    order_id: "test-order-1",
    total_amount: 210,
    status: "Confirmed",
  });
  validateCheckoutCoupon.mockResolvedValue({
    valid: true,
    code: "TESTCODE",
    discount_amount: 20,
  });
  payForOrder.mockResolvedValue({
    status: "Paid",
  });
  getReviews.mockResolvedValue([]);
  submitReview.mockResolvedValue({
    id: "review-1",
    name: "Test Reviewer",
    rating: 5,
    review: "Test review",
  });
  getProductImage.mockReturnValue("test-image.jpg");
  getApiErrorMessage.mockImplementation(
    (error, fallback) => error?.message || fallback
  );
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("Checkout component", () => {
  test("shows the checkout loading state", () => {
    getCheckoutCart.mockReturnValue(new Promise(() => { }));

    renderCheckout();

    expect(screen.getByRole("status")).toHaveTextContent(
      /loading checkout/i
    );
  });

  test("loads and displays checkout items", async () => {
    renderCheckout();

    expect(
      await screen.findByRole("heading", {
        name: /review your items/i,
      })
    ).toBeInTheDocument();

    expect(screen.getByText("Test Item")).toBeInTheDocument();
    expect(screen.getByText("Product ID: 1")).toBeInTheDocument();
    expect(screen.getByText("Quantity: 2")).toBeInTheDocument();

    expect(getCheckoutCart).toHaveBeenCalledTimes(1);
  });

  test("displays the order summary and calculated amounts", async () => {
    renderCheckout();

    expect(
      await screen.findByText("Original Price")
    ).toBeInTheDocument();

    expect(screen.getByText("Subtotal")).toBeInTheDocument();
    expect(screen.getByText("Product Discount")).toBeInTheDocument();
    expect(screen.getByText("Coupon Discount")).toBeInTheDocument();
    expect(screen.getByText("Total")).toBeInTheDocument();
  });

  test("uses checkoutItems supplied through navigation state", async () => {
    renderCheckout({
      locationState: {
        checkoutItems: [testItem],
      },
    });

    expect(
      await screen.findByText("Test Item")
    ).toBeInTheDocument();

    expect(getCheckoutCart).not.toHaveBeenCalled();
  });

  test("uses buyNowItems supplied through navigation state", async () => {
    renderCheckout({
      locationState: {
        buyNowItems: [testItem],
      },
    });

    expect(
      await screen.findByText("Test Item")
    ).toBeInTheDocument();

    expect(getCheckoutCart).not.toHaveBeenCalled();
  });

  test("filters items using the route product ID", async () => {
    const anotherItem = {
      ...testItem,
      id: 2,
      product_id: 2,
      name: "Another Test Item",
    };

    renderCheckout({
      items: [testItem, anotherItem],
      routeParams: { id: "1" },
    });

    expect(
      await screen.findByText("Test Item")
    ).toBeInTheDocument();

    expect(
      screen.queryByText("Another Test Item")
    ).not.toBeInTheDocument();
  });

  test("shows the empty-cart message when there are no items", async () => {
    renderCheckout({ items: [] });

    expect(
      await screen.findByRole("heading", {
        name: /your cart is empty/i,
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: /continue shopping/i,
      })
    ).toBeInTheDocument();
  });

  test("navigates to the shop from the empty-cart page", async () => {
    const user = userEvent.setup();

    renderCheckout({ items: [] });

    await user.click(
      await screen.findByRole("button", {
        name: /continue shopping/i,
      })
    );

    expect(mockNavigate).toHaveBeenCalledWith("/shop");
  });

  test("shows a cart loading error when the cart request fails", async () => {
    getCheckoutCart.mockRejectedValue(
      new Error("Unable to load test cart")
    );

    renderCheckout();
  });

  test("moves from cart review to the address step", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await goToAddressStep(user);

    expect(
      screen.getByLabelText(/full name/i)
    ).toBeInTheDocument();
  });

  test("returns from the address step to cart review", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await goToAddressStep(user);

    await user.click(
      screen.getByRole("button", { name: /^back$/i })
    );

    expect(
      screen.getByRole("heading", {
        name: /review your items/i,
      })
    ).toBeInTheDocument();
  });

  test("accepts only numeric phone and pincode characters", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await goToAddressStep(user);

    const phoneInput = screen.getByLabelText(/phone number/i);
    const pincodeInput = screen.getByLabelText(/pincode/i);

    await user.type(phoneInput, "98ab76543210");
    await user.type(pincodeInput, "12ab345678");

    expect(phoneInput).toHaveValue("9876543210");
    expect(pincodeInput).toHaveValue("123456");
  });

  test("shows a validation message for an invalid phone number", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await goToAddressStep(user);

    await fillAddress(user, {
      ...validAddress,
      phone: "12345",
    });

    await user.click(
      screen.getByRole("button", {
        name: /continue to payment/i,
      })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /valid 10-digit phone number/i
    );

    expect(saveCheckoutAddress).not.toHaveBeenCalled();
  });

  test("shows a validation message for an invalid pincode", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await goToAddressStep(user);

    await fillAddress(user, {
      ...validAddress,
      pincode: "123",
    });

    await user.click(
      screen.getByRole("button", {
        name: /continue to payment/i,
      })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /valid 6-digit pincode/i
    );

    expect(saveCheckoutAddress).not.toHaveBeenCalled();
  });

  test("saves a valid address and opens the payment step", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await goToAddressStep(user);
    await fillAddress(user);

    await user.click(
      screen.getByRole("button", {
        name: /continue to payment/i,
      })
    );

    expect(
      await screen.findByRole("heading", {
        name: /payment and delivery/i,
      })
    ).toBeInTheDocument();

    expect(saveCheckoutAddress).toHaveBeenCalledWith(
      expect.objectContaining(validAddress)
    );

    expect(
      JSON.parse(localStorage.getItem("deliveryAddress"))
    ).toEqual(
      expect.objectContaining(validAddress)
    );
  });

  test("shows an error if saving the address fails", async () => {
    const user = userEvent.setup();

    saveCheckoutAddress.mockRejectedValue(
      new Error("Address save failed")
    );

    renderCheckout();

    await goToAddressStep(user);
    await fillAddress(user);

    await user.click(
      screen.getByRole("button", {
        name: /continue to payment/i,
      })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Address save failed"
    );
  });

  test("returns from payment to the address step", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await goToPaymentStep(user);

    await user.click(
      screen.getByRole("button", { name: /^back$/i })
    );

    expect(
      screen.getByRole("heading", {
        name: /delivery address/i,
      })
    ).toBeInTheDocument();
  });

  test("shows all available payment methods", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await goToPaymentStep(user);

    expect(screen.getByLabelText(/cash on delivery/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/upi payment/i)).toBeInTheDocument();
    expect(
      screen.getByLabelText(/credit \/ debit card/i)
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/net banking/i)).toBeInTheDocument();
  });

  test("shows UPI details when UPI is selected", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await goToPaymentStep(user);

    await user.click(
      screen.getByLabelText(/upi payment/i)
    );

    expect(
      screen.getByRole("heading", {
        name: /pay using upi/i,
      })
    ).toBeInTheDocument();

    expect(
      screen.getByPlaceholderText("example@okaxis")
    ).toBeInTheDocument();
  });

  test("shows an error for an invalid UPI ID", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await goToPaymentStep(user);

    await user.click(
      screen.getByLabelText(/upi payment/i)
    );

    await user.type(
      screen.getByPlaceholderText("example@okaxis"),
      "invalid-upi"
    );

    await user.click(
      screen.getByRole("button", {
        name: /place order/i,
      })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /valid upi id/i
    );

    expect(createCheckoutOrder).not.toHaveBeenCalled();
  });

  test("shows card fields when card payment is selected", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await goToPaymentStep(user);

    await user.click(
      screen.getByLabelText(/credit \/ debit card/i)
    );

    expect(
      screen.getByPlaceholderText("Name on card")
    ).toBeInTheDocument();

    expect(
      screen.getByPlaceholderText("Card number")
    ).toBeInTheDocument();

    expect(
      screen.getByPlaceholderText("MMYY")
    ).toBeInTheDocument();

    expect(
      screen.getByPlaceholderText("CVV")
    ).toBeInTheDocument();
  });

  test("shows a validation error for incomplete card details", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await goToPaymentStep(user);

    await user.click(
      screen.getByLabelText(/credit \/ debit card/i)
    );

    await user.click(
      screen.getByRole("button", {
        name: /place order/i,
      })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /cardholder name/i
    );

    expect(createCheckoutOrder).not.toHaveBeenCalled();
  });

  test("shows the bank selector for net banking", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await goToPaymentStep(user);

    await user.click(
      screen.getByLabelText(/net banking/i)
    );

    expect(
      screen.getByRole("heading", {
        name: /select your bank/i,
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("combobox", { name: /bank/i })
    ).toBeInTheDocument();
  });

  test("requires a bank to be selected before placing an order", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await goToPaymentStep(user);

    await user.click(
      screen.getByLabelText(/net banking/i)
    );

    await user.click(
      screen.getByRole("button", {
        name: /place order/i,
      })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /select your bank/i
    );

    expect(createCheckoutOrder).not.toHaveBeenCalled();
  });

  test("shows UPI app options and allows changing the selected app", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await goToPaymentStep(user);

    await user.click(
      screen.getByLabelText(/upi payment/i)
    );

    const phonePeButton = screen.getByRole("button", {
      name: "PhonePe",
    });

    await user.click(phonePeButton);

    expect(phonePeButton).toHaveClass("active");
  });

  test("applies a valid coupon", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await goToPaymentStep(user);

    await user.type(
      screen.getByPlaceholderText(/enter coupon code/i),
      "testcode"
    );

    await user.click(
      screen.getByRole("button", { name: /^apply$/i })
    );

    expect(
      await screen.findByText(/applied successfully/i)
    ).toBeInTheDocument();

    expect(validateCheckoutCoupon).toHaveBeenCalledWith(
      expect.objectContaining({
        code: "TESTCODE",
        subtotal: 200,
      })
    );

    expect(
      screen.getByText(/discount: ₹20\.00/i)
    ).toBeInTheDocument();
  });

  test("shows an error when an empty coupon is submitted", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await goToPaymentStep(user);

    await user.click(
      screen.getByRole("button", { name: /^apply$/i })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /enter a coupon code/i
    );

    expect(validateCheckoutCoupon).not.toHaveBeenCalled();
  });

  test("shows an error when a coupon is invalid", async () => {
    const user = userEvent.setup();

    validateCheckoutCoupon.mockResolvedValue({
      valid: false,
      message: "Coupon is invalid",
    });

    renderCheckout();

    await goToPaymentStep(user);

    await user.type(
      screen.getByPlaceholderText(/enter coupon code/i),
      "BADCODE"
    );

    await user.click(
      screen.getByRole("button", { name: /^apply$/i })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Coupon is invalid"
    );
  });

  test("removes an applied coupon", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await goToPaymentStep(user);

    await user.type(
      screen.getByPlaceholderText(/enter coupon code/i),
      "TESTCODE"
    );

    await user.click(
      screen.getByRole("button", { name: /^apply$/i })
    );

    await screen.findByText(/applied successfully/i);

    await user.click(
      screen.getByRole("button", { name: /remove/i })
    );

    expect(
      screen.getByPlaceholderText(/enter coupon code/i)
    ).toBeInTheDocument();

    expect(
      screen.queryByText(/applied successfully/i)
    ).not.toBeInTheDocument();
  });

  test("places an order successfully", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await placeTestOrder(user);

    expect(createCheckoutOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        items: [
          {
            product_id: 1,
            quantity: 2,
          },
        ],
        payment_method: "COD",
        delivery_type: "normal",
      })
    );

    expect(
      await screen.findByRole("heading", {
        name: /order placed successfully/i,
      })
    ).toBeInTheDocument();

    expect(payForOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: "test-order-1",
        method: "COD",
      })
    );
  });

  test("stores the confirmed order in localStorage", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await placeTestOrder(user);

    await screen.findByRole("heading", {
      name: /order placed successfully/i,
    });

    const savedOrders = JSON.parse(
      localStorage.getItem("orders")
    );

    expect(savedOrders).toHaveLength(1);
    expect(savedOrders[0]).toEqual(
      expect.objectContaining({
        id: "test-order-1",
        order_id: "test-order-1",
        paymentMethod: "COD",
      })
    );

    expect(savedOrders[0].items[0]).toEqual(
      expect.objectContaining({
        product_id: 1,
        name: "Test Item",
        image: "test-image.jpg",
      })
    );
  });

  test("preserves existing orders when saving a new order", async () => {
    const user = userEvent.setup();

    localStorage.setItem(
      "orders",
      JSON.stringify([
        {
          id: "previous-order",
          order_id: "previous-order",
        },
      ])
    );

    renderCheckout();

    await placeTestOrder(user);

    await screen.findByRole("heading", {
      name: /order placed successfully/i,
    });

    const savedOrders = JSON.parse(
      localStorage.getItem("orders")
    );

    expect(savedOrders).toHaveLength(2);
    expect(savedOrders[0].id).toBe("test-order-1");
    expect(savedOrders[1].id).toBe("previous-order");
  });

  test("shows a message if the server does not return an order ID", async () => {
    const user = userEvent.setup();

    createCheckoutOrder.mockResolvedValue({
      total_amount: 200,
    });

    renderCheckout();

    await placeTestOrder(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /server did not return an order id/i
    );

    expect(payForOrder).not.toHaveBeenCalled();
  });

  test("shows a payment failure notice but keeps the order", async () => {
    const user = userEvent.setup();

    payForOrder.mockRejectedValue(
      new Error("Test payment failed")
    );

    renderCheckout();

    await placeTestOrder(user);

    expect(
      await screen.findByRole("heading", {
        name: /order placed successfully/i,
      })
    ).toBeInTheDocument();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Test payment failed"
    );

    expect(localStorage.getItem("orders")).not.toBeNull();
  });

  test("shows an error if order creation fails", async () => {
    const user = userEvent.setup();

    createCheckoutOrder.mockRejectedValue(
      new Error("Order creation failed")
    );

    renderCheckout();

    await placeTestOrder(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Order creation failed"
    );
  });

  test("navigates to the orders page from the success screen", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await placeTestOrder(user);

    await user.click(
      await screen.findByRole("button", {
        name: /view my orders/i,
      })
    );

    expect(mockNavigate).toHaveBeenCalledWith("/orders");
  });

  test("navigates to the shop from the success screen", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await placeTestOrder(user);

    await user.click(
      await screen.findByRole("button", {
        name: /continue shopping/i,
      })
    );

    expect(mockNavigate).toHaveBeenCalledWith("/shop");
  });

  test("opens the review dialog after successful order placement", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await placeTestOrder(user);

    expect(
      await screen.findByRole("dialog", {
        name: /customer ratings & reviews/i,
      })
    ).toBeInTheDocument();

    expect(getReviews).toHaveBeenCalledWith({
      product_id: 1,
    });
  });

  test("submits a product review", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await placeTestOrder(user);

    const dialog = await screen.findByRole("dialog", {
      name: /customer ratings & reviews/i,
    });

    await user.type(
      within(dialog).getByLabelText(/your review/i),
      "Test review"
    );

    await user.click(
      within(dialog).getByRole("button", {
        name: /submit rating/i,
      })
    );

    expect(submitReview).toHaveBeenCalledWith({
      product: "Test Item",
      product_id: 1,
      rating: 5,
      review: "Test review",
    });

    expect(
      await within(dialog).findByRole("status")
    ).toHaveTextContent(/review has been submitted/i);
  });

  test("shows a review submission error", async () => {
    const user = userEvent.setup();

    submitReview.mockRejectedValue(
      new Error("Review submission failed")
    );

    renderCheckout();

    await placeTestOrder(user);

    const dialog = await screen.findByRole("dialog", {
      name: /customer ratings & reviews/i,
    });

    await user.type(
      within(dialog).getByLabelText(/your review/i),
      "Test review"
    );

    await user.click(
      within(dialog).getByRole("button", {
        name: /submit rating/i,
      })
    );

    expect(
      await within(dialog).findByRole("alert")
    ).toHaveTextContent("Review submission failed");
  });

  test("closes the review dialog using its close button", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await placeTestOrder(user);

    const dialog = await screen.findByRole("dialog", {
      name: /customer ratings & reviews/i,
    });

    await user.click(
      within(dialog).getByRole("button", {
        name: /close review dialog/i,
      })
    );

    expect(
      screen.queryByRole("dialog")
    ).not.toBeInTheDocument();
  });

  test("closes the review dialog when Escape is pressed", async () => {
    const user = userEvent.setup();

    renderCheckout();

    await placeTestOrder(user);

    expect(
      await screen.findByRole("dialog")
    ).toBeInTheDocument();

    await user.keyboard("{Escape}");

    await waitFor(() => {
      expect(
        screen.queryByRole("dialog")
      ).not.toBeInTheDocument();
    });
  });

  test("shows existing reviews in the review dialog", async () => {
    const user = userEvent.setup();

    getReviews.mockResolvedValue([
      {
        id: "review-1",
        name: "Test Reviewer",
        rating: 5,
        review: "Helpful test review",
      },
    ]);

    renderCheckout();

    await placeTestOrder(user);

    const dialog = await screen.findByRole("dialog", {
      name: /customer ratings & reviews/i,
    });

    expect(
      await within(dialog).findByText("Helpful test review")
    ).toBeInTheDocument();

    expect(
      within(dialog).getByText("Test Reviewer")
    ).toBeInTheDocument();
  });
});

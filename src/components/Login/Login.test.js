
import React from "react";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter } from "react-router-dom";

import Login from "./Login";

import {
    loginUser,
    getCurrentUser,
    logoutUser,
} from "../../api/loginApi";

jest.mock("../../api/loginApi", () => ({
    loginUser: jest.fn(),
    getCurrentUser: jest.fn(),
    logoutUser: jest.fn(),
}));

const mockUser = {
    id: 999,
    name: "Demo User",
    username: "demo_user",
    email: "demo@example.test",
};

const renderLogin = (props = {}) => {
    return render(
        <MemoryRouter>
            <Login {...props} />
        </MemoryRouter>
    );
};

describe("MediKart Login Component", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        localStorage.clear();

        loginUser.mockResolvedValue({
            access_token: "dummy-token",
        });

        getCurrentUser.mockResolvedValue(mockUser);

        logoutUser.mockImplementation(() => {
            localStorage.removeItem("access_token");
        });

        jest.spyOn(window, "alert").mockImplementation(() => { });
    });

    afterEach(() => {
        cleanup();
        jest.restoreAllMocks();
        localStorage.clear();
    });

    test("renders Login component", () => {
        renderLogin();

        expect(
            screen.getByRole("heading", { name: "Login" })
        ).toBeInTheDocument();
    });

    test("displays MediKart logo", () => {
        renderLogin();

        expect(screen.getByText("MEDI")).toBeInTheDocument();
        expect(screen.getByText("KART")).toBeInTheDocument();
    });

    test("displays email and password fields", () => {
        renderLogin();

        expect(
            screen.getByRole("textbox", {
                name: /email or username/i,
            })
        ).toBeInTheDocument();

        expect(screen.getByLabelText("Password")).toBeInTheDocument();
    });

    test("accepts email input", () => {
        renderLogin();

        const email = screen.getByRole("textbox", {
            name: /email or username/i,
        });

        fireEvent.change(email, {
            target: { value: "demo@example.test" },
        });

        expect(email).toHaveValue("demo@example.test");
    });

    test("accepts password input", () => {
        renderLogin();

        const password = screen.getByLabelText("Password");

        fireEvent.change(password, {
            target: { value: "dummy-password" },
        });

        expect(password).toHaveValue("dummy-password");
    });

    test("shows password when eye button is clicked", () => {
        renderLogin();

        fireEvent.click(
            screen.getByRole("button", { name: /show password/i })
        );

        expect(screen.getByLabelText("Password")).toHaveAttribute(
            "type",
            "text"
        );
    });

    test("hides password when eye button is clicked again", () => {
        renderLogin();

        fireEvent.click(
            screen.getByRole("button", { name: /show password/i })
        );

        fireEvent.click(
            screen.getByRole("button", { name: /hide password/i })
        );

        expect(screen.getByLabelText("Password")).toHaveAttribute(
            "type",
            "password"
        );
    });

    test("allows Remember me selection", () => {
        renderLogin();

        const checkbox = screen.getByRole("checkbox", {
            name: /remember me/i,
        });

        fireEvent.click(checkbox);

        expect(checkbox).toBeChecked();
    });

    test("shows alert when email and password are empty", () => {
        renderLogin();

        fireEvent.click(
            screen.getByRole("button", { name: /^login$/i })
        );

        expect(window.alert).toHaveBeenCalledWith(
            "Please enter email/username and password."
        );

        expect(loginUser).not.toHaveBeenCalled();
    });

    test("successfully logs in with dummy credentials", async () => {
        const onClose = jest.fn();

        renderLogin({ onClose });

        fireEvent.change(
            screen.getByRole("textbox", {
                name: /email or username/i,
            }),
            {
                target: { value: "DEMO@EXAMPLE.TEST" },
            }
        );

        fireEvent.change(screen.getByLabelText("Password"), {
            target: { value: "dummy-password" },
        });

        fireEvent.click(
            screen.getByRole("button", { name: /^login$/i })
        );

        await waitFor(() => {
            expect(loginUser).toHaveBeenCalledWith(
                "demo@example.test",
                "dummy-password"
            );

            expect(getCurrentUser).toHaveBeenCalled();
            expect(onClose).toHaveBeenCalled();
        });

        expect(localStorage.getItem("access_token")).toBe(
            "dummy-token"
        );

        expect(localStorage.getItem("isLoggedIn")).toBe("true");

        expect(JSON.parse(localStorage.getItem("user"))).toEqual(
            mockUser
        );
    });

    test("saves Remember me preference", async () => {
        renderLogin();

        fireEvent.change(
            screen.getByRole("textbox", {
                name: /email or username/i,
            }),
            {
                target: { value: "demo@example.test" },
            }
        );

        fireEvent.change(screen.getByLabelText("Password"), {
            target: { value: "dummy-password" },
        });

        fireEvent.click(
            screen.getByRole("checkbox", { name: /remember me/i })
        );

        fireEvent.click(
            screen.getByRole("button", { name: /^login$/i })
        );

        await waitFor(() => {
            expect(localStorage.getItem("rememberMe")).toBe("true");
        });
    });

    test("handles login failure", async () => {
        loginUser.mockRejectedValue(
            new Error("Invalid login credentials")
        );

        renderLogin();

        fireEvent.change(
            screen.getByRole("textbox", {
                name: /email or username/i,
            }),
            {
                target: { value: "demo@example.test" },
            }
        );

        fireEvent.change(screen.getByLabelText("Password"), {
            target: { value: "wrong-password" },
        });

        fireEvent.click(
            screen.getByRole("button", { name: /^login$/i })
        );

        await waitFor(() => {
            expect(logoutUser).toHaveBeenCalled();

            expect(window.alert).toHaveBeenCalledWith(
                "Invalid login credentials"
            );
        });
    });

    test("opens Forgot Password", () => {
        const onSwitchToForgotPassword = jest.fn();

        renderLogin({ onSwitchToForgotPassword });

        fireEvent.click(
            screen.getByRole("button", {
                name: /forgot password/i,
            })
        );

        expect(onSwitchToForgotPassword).toHaveBeenCalled();
    });

    test("opens Register component", () => {
        const onSwitchToRegister = jest.fn();

        renderLogin({ onSwitchToRegister });

        fireEvent.click(
            screen.getByRole("button", {
                name: /create account/i,
            })
        );

        expect(onSwitchToRegister).toHaveBeenCalled();
    });

    test("closes login popup", () => {
        const onClose = jest.fn();

        renderLogin({ onClose });

        fireEvent.click(
            screen.getByRole("button", { name: /close login/i })
        );

        expect(onClose).toHaveBeenCalled();
    });

    test("closes popup when clicking outside", () => {
        const onClose = jest.fn();

        const { container } = renderLogin({ onClose });

        fireEvent.mouseDown(container.firstChild);

        expect(onClose).toHaveBeenCalled();
    });

    test("does not close popup when clicking inside", () => {
        const onClose = jest.fn();

        const { container } = renderLogin({ onClose });

        fireEvent.mouseDown(
            container.querySelector(".login-popup")
        );

        expect(onClose).not.toHaveBeenCalled();
    });

    test("displays login image", () => {
        renderLogin();

        expect(
            screen.getByRole("img", { name: /medikart login/i })
        ).toBeInTheDocument();
    });

    test("dispatches welcome event after successful login", async () => {
        const welcomeHandler = jest.fn();

        window.addEventListener(
            "medikart:welcome",
            welcomeHandler
        );

        renderLogin();

        fireEvent.change(
            screen.getByRole("textbox", {
                name: /email or username/i,
            }),
            {
                target: { value: "demo@example.test" },
            }
        );

        fireEvent.change(screen.getByLabelText("Password"), {
            target: { value: "dummy-password" },
        });

        fireEvent.click(
            screen.getByRole("button", { name: /^login$/i })
        );

        await waitFor(() => {
            expect(welcomeHandler).toHaveBeenCalled();
        });

        expect(
            welcomeHandler.mock.calls[0][0].detail.message
        ).toBe("Welcome back, Demo User!");

        window.removeEventListener(
            "medikart:welcome",
            welcomeHandler
        );
    });
});

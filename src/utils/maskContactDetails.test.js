import { maskEmail, maskPhone } from "./maskContactDetails";

test("masks email local part to first character, XXXX and last two characters", () => {
    expect(maskEmail("satender@example.com")).toBe("sXXXXer@example.com");
    expect(maskEmail("ab@example.com")).toBe("XXXX@example.com");
});

test("keeps the email domain readable", () => {
    expect(maskEmail("satender@example.com")).toMatch(/@example\.com$/);
});

test("shows xxxxxxx for missing emails", () => {
    expect(maskEmail(null)).toBe("xxxxxxx");
    expect(maskEmail(undefined)).toBe("xxxxxxx");
    expect(maskEmail("   ")).toBe("xxxxxxx");
});

test("masks phone to first digit, XXXX and last two digits", () => {
    expect(maskPhone("9182513854")).toBe("9XXXX54");
    expect(maskPhone(9876543210)).toBe("9XXXX10");
});

test("shows xxxxxxx for missing phone numbers", () => {
    expect(maskPhone(null)).toBe("xxxxxxx");
    expect(maskPhone(undefined)).toBe("xxxxxxx");
    expect(maskPhone("")).toBe("xxxxxxx");
});

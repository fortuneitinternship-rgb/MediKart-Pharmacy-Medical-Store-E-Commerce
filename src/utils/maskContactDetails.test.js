import { maskEmail, maskPhone } from "./maskContactDetails";

test("masks email local parts while preserving the domain", () => {
    expect(maskEmail("satender@example.com")).toBe("s******@example.com");
    expect(maskEmail("invalid-email")).toBe("—");
});

test("masks ten-digit phones with only the first and last two digits visible", () => {
    expect(maskPhone("9182513854")).toBe("91xxxxxx54");
    expect(maskPhone(9876543210)).toBe("98xxxxxx10");
    expect(maskPhone(null)).toBe("—");
});

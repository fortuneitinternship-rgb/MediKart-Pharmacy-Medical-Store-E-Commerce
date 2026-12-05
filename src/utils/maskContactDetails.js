/*
 * Masking rule for phone numbers and emails shown in the admin and delivery
 * screens:
 *   - keep the first 1 character and the last 2 characters,
 *   - replace everything in between with XXXX,
 *   - a missing (null / empty) value is shown as xxxxxxx.
 *
 * Email: only the part before "@" is masked, the domain stays readable
 *        (satender@example.com -> sXXXXer@example.com).
 * Phone: all digits are masked (9182513854 -> 9XXXX54).
 * Values of 3 characters or fewer are fully hidden as XXXX so that masking
 * never reveals the whole value.
 */

export const MISSING_VALUE_MASK = "xxxxxxx";

const maskText = (text) => {
    if (text.length <= 3) return "XXXX";
    return `${text[0]}XXXX${text.slice(-2)}`;
};

export const maskPhone = (phone) => {
    if (phone === null || phone === undefined) return MISSING_VALUE_MASK;
    const digits = String(phone).replace(/\D/g, "");
    if (!digits) return MISSING_VALUE_MASK;
    return maskText(digits);
};

export const maskEmail = (email) => {
    if (email === null || email === undefined) return MISSING_VALUE_MASK;
    const text = String(email).trim();
    if (!text) return MISSING_VALUE_MASK;
    const at = text.lastIndexOf("@");
    if (at > 0) {
        return `${maskText(text.slice(0, at))}${text.slice(at)}`;
    }
    return maskText(text);
};

export const maskEmail = (email) => {
    if (typeof email !== "string" || !email.includes("@")) return "—";
    const [local, ...domainParts] = email.split("@");
    const domain = domainParts.join("@");
    if (!local || !domain) return "—";
    return `${local[0]}******@${domain}`;
};

export const maskPhone = (phone) => {
    if (typeof phone !== "string" && typeof phone !== "number") return "—";
    const digits = String(phone).replace(/\D/g, "");
    if (digits.length === 10) {
        return `${digits.slice(0, 2)}xxxxxx${digits.slice(-2)}`;
    }
    if (digits.length > 4) {
        return `${digits.slice(0, 2)}${"x".repeat(digits.length - 4)}${digits.slice(-2)}`;
    }
    return digits ? "xxxxxx" : "—";
};

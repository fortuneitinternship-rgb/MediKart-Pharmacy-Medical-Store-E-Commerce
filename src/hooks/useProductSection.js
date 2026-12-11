import { useCallback, useEffect, useState } from "react";

/**
 * Loads one of the product sections from the database.
 * The section refreshes when Admin saves a product, when the browser tab
 * becomes visible again, and when the window regains focus.
 */
export default function useProductSection(loader, sectionName) {
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadProducts = useCallback(async () => {
        try {
            setError("");
            const result = await loader();
            setProducts(Array.isArray(result) ? result : []);
        } catch (requestError) {
            setError(
                requestError?.response?.data?.detail ||
                `${sectionName} products could not be loaded.`
            );
        } finally {
            setLoading(false);
        }
    }, [loader, sectionName]);

    useEffect(() => {
        loadProducts();

        const handleProductUpdate = () => loadProducts();
        const handleVisibility = () => {
            if (document.visibilityState === "visible") loadProducts();
        };

        window.addEventListener("medikart:products-updated", handleProductUpdate);
        window.addEventListener("focus", handleProductUpdate);
        document.addEventListener("visibilitychange", handleVisibility);

        return () => {
            window.removeEventListener("medikart:products-updated", handleProductUpdate);
            window.removeEventListener("focus", handleProductUpdate);
            document.removeEventListener("visibilitychange", handleVisibility);
        };
    }, [loadProducts]);

    return { products, loading, error, refresh: loadProducts };
}

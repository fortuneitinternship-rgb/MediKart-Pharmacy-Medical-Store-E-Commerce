import React, { useCallback, useEffect, useState } from "react";
import { FiPlus, FiRefreshCw } from "react-icons/fi";
import api, { getApiErrorMessage } from "../../services/api";
import { getProductImage, handleProductImageError } from "../../utils/productImage";

const LOW_STOCK_THRESHOLD = 10;
const blankOrder = { vendor_name: "", quantity: "", note: "" };

/*
 * Admin "Vendor" page: products running low are listed here, and the admin
 * places a restock request with a vendor. When the stock arrives the admin
 * marks the request received, which adds the quantity to product stock.
 */
export default function VendorRestock() {
    const [lowStock, setLowStock] = useState([]);
    const [vendorOrders, setVendorOrders] = useState([]);
    const [selected, setSelected] = useState(null);
    const [showNewProductForm, setShowNewProductForm] = useState(false);
    const [availableProducts, setAvailableProducts] = useState([]);
    const [newProductId, setNewProductId] = useState("");
    const [form, setForm] = useState(blankOrder);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const [stockResult, orderResult] = await Promise.all([
                api.get("/api/admin/vendor/low-stock", { params: { threshold: LOW_STOCK_THRESHOLD } }),
                api.get("/api/admin/vendor/orders"),
            ]);
            setLowStock(Array.isArray(stockResult.data) ? stockResult.data : []);
            setVendorOrders(Array.isArray(orderResult.data) ? orderResult.data : []);
        } catch (err) {
            setError(getApiErrorMessage(err, "Could not load vendor restock data."));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    useEffect(() => {
        if (!notice) return undefined;
        const timer = window.setTimeout(() => setNotice(""), 5000);
        return () => window.clearTimeout(timer);
    }, [notice]);

    const openRestock = (product) => {
        setSelected(product);
        setShowNewProductForm(false);
        setForm(blankOrder);
        setError("");
    };

    const openNewProductAssignment = async () => {
        setError("");
        try {
            const result = await api.get("/api/products/admin/all");
            const products = Array.isArray(result.data) ? result.data : [];
            setAvailableProducts(products);
            setNewProductId(products[0]?.id ? String(products[0].id) : "");
            setForm(blankOrder);
            setSelected(null);
            setShowNewProductForm(true);
        } catch (err) {
            setError(getApiErrorMessage(err, "Could not load products to assign to a vendor."));
        }
    };

    const submitNewProductAssignment = async (event) => {
        event.preventDefault();
        const product = availableProducts.find((item) => String(item.id) === String(newProductId));
        if (!product) {
            setError("Please select a product from the catalogue.");
            return;
        }
        setSaving(true);
        setError("");
        try {
            await api.post("/api/admin/vendor/orders", {
                product_id: product.id,
                quantity: Number(form.quantity),
                vendor_name: form.vendor_name.trim(),
                note: form.note.trim() || "New product assignment",
            });
            setNotice(`${product.name} has been sent to ${form.vendor_name.trim()} for vendor processing.`);
            setShowNewProductForm(false);
            await load();
        } catch (err) {
            setError(getApiErrorMessage(err, "Could not assign this product to the vendor."));
        } finally {
            setSaving(false);
        }
    };

    const submitRestock = async (event) => {
        event.preventDefault();
        if (!selected) return;
        setSaving(true);
        setError("");
        try {
            await api.post("/api/admin/vendor/orders", {
                product_id: selected.id,
                quantity: Number(form.quantity),
                vendor_name: form.vendor_name.trim(),
                note: form.note.trim() || null,
            });
            setNotice(`Restock requested for ${selected.name}.`);
            setSelected(null);
            await load();
        } catch (err) {
            setError(getApiErrorMessage(err, "Could not place this restock request."));
        } finally {
            setSaving(false);
        }
    };

    const receive = async (order) => {
        setError("");
        try {
            await api.patch(`/api/admin/vendor/orders/${order.id}/receive`);
            setNotice(`${order.quantity} units of ${order.product_name} added to stock.`);
            await load();
        } catch (err) {
            setError(getApiErrorMessage(err, "Could not mark this restock as received."));
        }
    };

    const cancel = async (order) => {
        setError("");
        try {
            await api.patch(`/api/admin/vendor/orders/${order.id}/cancel`);
            setNotice(`Restock request for ${order.product_name} cancelled.`);
            await load();
        } catch (err) {
            setError(getApiErrorMessage(err, "Could not cancel this restock request."));
        }
    };

    return (
        <div className="vendor-restock">
            {error && <p className="admin-alert admin-alert-error" role="alert">{error}</p>}
            {notice && <div className="admin-toast" role="status">{notice}</div>}

            <section className="vendor-restock-summary">
                <article><span>Low stock products</span><strong>{lowStock.length}</strong><small>Need supplier replenishment</small></article>
                <article><span>Open vendor requests</span><strong>{vendorOrders.filter((order) => order.status === "Requested").length}</strong><small>Waiting for stock arrival</small></article>
                <article><span>Received orders</span><strong>{vendorOrders.filter((order) => order.status === "Received").length}</strong><small>Stock added to catalogue</small></article>
                <article><span>Total vendor orders</span><strong>{vendorOrders.length}</strong><small>All supplier transactions</small></article>
            </section>
            <section className="admin-section-surface vendor-restock-overview">
                <div className="admin-section-header"><div><h2>Vendor order overview</h2><p>Supplier request status summary</p></div></div>
                <div className="vendor-restock-bars">
                    {[
                        ["Requested", vendorOrders.filter((order) => order.status === "Requested").length, "#f59e0b"],
                        ["Received", vendorOrders.filter((order) => order.status === "Received").length, "#16a36a"],
                        ["Cancelled", vendorOrders.filter((order) => order.status === "Cancelled").length, "#ef4444"],
                    ].map(([label, value, color]) => <div key={label}><span>{label}</span><div><i style={{ width: `${vendorOrders.length ? (value / vendorOrders.length) * 100 : 0}%`, background: color }} /></div><strong>{value}</strong></div>)}
                </div>
            </section>
            <section className="admin-section-surface">
                <div className="admin-section-header">
                    <div>
                        <h2>Low stock products</h2>
                        <p>Products at {LOW_STOCK_THRESHOLD} units or fewer. Request more stock from a vendor.</p>
                    </div>
                    <div className="admin-row-actions">
                        <button className="admin-primary-btn" type="button" onClick={openNewProductAssignment}>
                            <FiPlus /> New Product
                        </button>
                        <button className="admin-secondary-btn" type="button" onClick={load} disabled={loading}>
                            <FiRefreshCw /> Refresh
                        </button>
                    </div>
                </div>

                <div className="admin-table-scroll">
                    <table className="admin-table">
                        <thead>
                            <tr>
                                <th>Product</th>
                                <th>Category</th>
                                <th>Current stock</th>
                                <th>Restock already requested</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {lowStock.map((product) => (
                                <tr key={product.id}>
                                    <td>
                                        <div className="admin-product-cell">
                                            <img
                                                src={getProductImage(product.image, product.name, product.category)}
                                                alt={product.name}
                                                onError={(event) => handleProductImageError(event, product.name, product.category)}
                                            />
                                            <strong>{product.name}</strong>
                                        </div>
                                    </td>
                                    <td>{product.category || "—"}</td>
                                    <td>
                                        <span className={`admin-stock ${product.stock <= 0 ? "low" : "in"}`}>
                                            {product.stock} units
                                        </span>
                                    </td>
                                    <td>{product.open_restock_quantity} units</td>
                                    <td>
                                        <button className="admin-primary-btn" type="button" onClick={() => openRestock(product)}>
                                            <FiPlus /> Order stock
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {!loading && lowStock.length === 0 && (
                                <tr><td colSpan="5" className="admin-empty">All products have healthy stock.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>

            {showNewProductForm && (
                <section className="admin-section-surface">
                    <form onSubmit={submitNewProductAssignment} className="admin-form-grid">
                        <h2 className="admin-field-wide">Assign a new product to a vendor</h2>
                        <label className="admin-field admin-field-wide">
                            Product
                            <select value={newProductId} onChange={(e) => setNewProductId(e.target.value)} required>
                                <option value="">Select product</option>
                                {availableProducts.map((product) => (
                                    <option key={product.id} value={product.id}>{product.name}</option>
                                ))}
                            </select>
                        </label>
                        <label className="admin-field">
                            Vendor name
                            <input value={form.vendor_name} onChange={(e) => setForm((current) => ({ ...current, vendor_name: e.target.value }))} required minLength={2} maxLength={150} />
                        </label>
                        <label className="admin-field">
                            Quantity requested
                            <input type="number" min="1" max="100000" step="1" value={form.quantity} onChange={(e) => setForm((current) => ({ ...current, quantity: e.target.value }))} required />
                        </label>
                        <label className="admin-field admin-field-wide">
                            Note for vendor (optional)
                            <textarea rows="2" maxLength={1000} value={form.note} onChange={(e) => setForm((current) => ({ ...current, note: e.target.value }))} />
                        </label>
                        <div className="admin-modal-actions admin-field-wide">
                            <button type="button" className="admin-secondary-btn" onClick={() => setShowNewProductForm(false)}>Cancel</button>
                            <button type="submit" className="admin-primary-btn" disabled={saving || !availableProducts.length}>{saving ? "Sending…" : "Send to Vendor"}</button>
                        </div>
                        {!availableProducts.length && <p className="admin-field-wide admin-empty">No products are available in the catalogue yet.</p>}
                    </form>
                </section>
            )}

            {selected && (
                <section className="admin-section-surface">
                    <form onSubmit={submitRestock} className="admin-form-grid">
                        <h2 className="admin-field-wide">Order more stock: {selected.name}</h2>
                        <label className="admin-field">
                            Vendor name
                            <input
                                value={form.vendor_name}
                                onChange={(e) => setForm((current) => ({ ...current, vendor_name: e.target.value }))}
                                required
                                minLength={2}
                                maxLength={150}
                            />
                        </label>
                        <label className="admin-field">
                            Quantity to order
                            <input
                                type="number"
                                min="1"
                                max="100000"
                                step="1"
                                value={form.quantity}
                                onChange={(e) => setForm((current) => ({ ...current, quantity: e.target.value }))}
                                required
                            />
                        </label>
                        <label className="admin-field admin-field-wide">
                            Note for the vendor (optional)
                            <textarea
                                rows="2"
                                maxLength={1000}
                                value={form.note}
                                onChange={(e) => setForm((current) => ({ ...current, note: e.target.value }))}
                            />
                        </label>
                        <div className="admin-modal-actions admin-field-wide">
                            <button type="button" className="admin-secondary-btn" onClick={() => setSelected(null)}>Cancel</button>
                            <button type="submit" className="admin-primary-btn" disabled={saving}>
                                {saving ? "Sending…" : "Send restock request"}
                            </button>
                        </div>
                    </form>
                </section>
            )}

            <section className="admin-section-surface">
                <div className="admin-section-header">
                    <div>
                        <h2>Restock requests</h2>
                        <p>Mark a request received once the vendor delivers the stock.</p>
                    </div>
                </div>
                <div className="admin-table-scroll">
                    <table className="admin-table">
                        <thead>
                            <tr>
                                <th>Product</th>
                                <th>Vendor</th>
                                <th>Quantity</th>
                                <th>Note</th>
                                <th>Requested</th>
                                <th>Status</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {vendorOrders.map((order) => (
                                <tr key={order.id}>
                                    <td>{order.product_name}</td>
                                    <td>{order.vendor_name}</td>
                                    <td>{order.quantity}</td>
                                    <td>{order.note || "—"}</td>
                                    <td>{order.created_at ? new Date(order.created_at).toLocaleString("en-IN") : "—"}</td>
                                    <td>
                                        <span className={`admin-status ${order.status === "Received" ? "active" : order.status === "Cancelled" ? "inactive" : ""}`}>
                                            {order.status}
                                        </span>
                                    </td>
                                    <td>
                                        {order.status === "Requested" ? (
                                            <div className="admin-row-actions">
                                                <button type="button" onClick={() => receive(order)}>Mark received</button>
                                                <button type="button" className="danger" onClick={() => cancel(order)}>Cancel</button>
                                            </div>
                                        ) : "—"}
                                    </td>
                                </tr>
                            ))}
                            {!loading && vendorOrders.length === 0 && (
                                <tr><td colSpan="7" className="admin-empty">No restock requests yet.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
}

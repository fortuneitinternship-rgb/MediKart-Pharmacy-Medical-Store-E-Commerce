import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiActivity, FiBox, FiChevronDown, FiChevronRight, FiClipboard, FiCreditCard, FiEdit2, FiFileText, FiGrid, FiLock, FiLogOut, FiMenu, FiMessageSquare, FiPackage, FiPlus, FiRefreshCw, FiSearch, FiSettings, FiShoppingCart, FiStar, FiTag, FiTrash2, FiTrendingUp, FiTruck, FiUsers, FiX } from "react-icons/fi";
import api, { getApiErrorMessage } from "../services/api";
import { getCurrentUser, logoutUser } from "../api/loginApi";
import DeliveryDashboard from "../admin/delivery/DeliveryDashboard";
import AdminMessages from "../admin/AdminMessages";
import AdminPasswordResetRequests from "../admin/AdminPasswordResetRequests";
import AdminPrescriptions from "../admin/AdminPrescriptions";
import { getProductImage, handleProductImageError, } from "../utils/productImage";
import "./AdminPanel.css";
import "./AdminPanelCharts.css";

const blankProduct = { name: "", brand: "", category: "", description: "", price: "", discount_price: "", stock: "0", image: "", pack_size: "", is_active: true, is_featured: false, is_trending: false, is_flash_sale: false };
const blankCategory = { name: "", description: "", image: "" };
const menu = [
  { title: "OVERVIEW", items: [{ id: "overview", label: "Dashboard", icon: FiGrid }] },
  { title: "STORE MANAGEMENT", items: [{ id: "products", label: "Products", icon: FiPackage }, { id: "inventory", label: "Inventory & stock", icon: FiBox }, { id: "sales", label: "Product sales", icon: FiTrendingUp }, { id: "orders", label: "Orders", icon: FiShoppingCart }, { id: "categories", label: "Categories", icon: FiTag }, { id: "payments", label: "Payments", icon: FiCreditCard }] },
  { title: "CUSTOMERS", items: [{ id: "customers", label: "Users", icon: FiUsers }, { id: "messages", label: "Notifications", icon: FiMessageSquare }, { id: "password-resets", label: "Password reset requests", icon: FiLock }] },
  { title: "FULFILMENT", items: [{ id: "deliveries", label: "Delivery", icon: FiTruck }] },
  { title: "SYSTEM", items: [{ id: "reviews", label: "Product reviews", icon: FiStar }, { id: "prescriptions", label: "Prescriptions", icon: FiFileText }, { id: "settings", label: "Setting", icon: FiSettings }] },
];
const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const formatOrderDate = (value) => {
  if (!value) return "Date not available";
  const text = String(value);
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(text);
  const parsed = new Date(hasTimezone ? text : `${text}Z`);
  if (Number.isNaN(parsed.getTime())) return text;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(parsed);
};

export default function AdminPanel() {
  const navigate = useNavigate();
  const [section, setSection] = useState("overview");
  const [user, setUser] = useState(null);
  const [metrics, setMetrics] = useState({});
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [productSales, setProductSales] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [selectedMetric, setSelectedMetric] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(blankProduct);
  const [categoryForm, setCategoryForm] = useState(blankCategory);
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [backendHealth, setBackendHealth] = useState(null);
  const [saving, setSaving] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [dashboardResult, productResult, orderResult, customerResult, paymentResult, categoryResult, salesResult, reviewResult] = await Promise.all([
        api.get("/api/admin/dashboard"),
        api.get("/api/products/admin/all"),
        api.get("/api/admin/orders", { params: { limit: 100 } }),
        api.get("/api/admin/users"),
        api.get("/api/admin/payments"),
        api.get("/api/admin/categories"),
        api.get("/api/admin/product-sales", { params: { window_days: 30 } }),
        api.get("/api/reviews"),
      ]);
      setMetrics(dashboardResult.data.metrics || {});
      setProducts(Array.isArray(productResult.data) ? productResult.data : []);
      setOrders(Array.isArray(orderResult.data) ? orderResult.data : []);
      setCustomers(Array.isArray(customerResult.data) ? customerResult.data : []);
      setPayments(Array.isArray(paymentResult.data) ? paymentResult.data : []);
      setCategories(Array.isArray(categoryResult.data) ? categoryResult.data : []);
      setProductSales(Array.isArray(salesResult.data.products) ? salesResult.data.products : []);
      setReviews(Array.isArray(reviewResult.data) ? reviewResult.data : []);
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to load Admin Panel data. Check the API server and administrator access."));
      if ([401, 403].includes(err.response?.status)) {
        logoutUser(); navigate("/admin/login", { replace: true });
      }
    } finally { setLoading(false); }
  }, [navigate]);

  useEffect(() => {
    let active = true;
    getCurrentUser().then((current) => {
      if (!active) return; if (!current?.is_admin) { logoutUser(); navigate("/admin/login", { replace: true }); return; } setUser(current);
    }).catch(() => { if (active) navigate("/admin/login", { replace: true }); });
    return () => { active = false; };
  }, [navigate]);
  useEffect(() => { if (user?.is_admin) loadAll(); }, [user, loadAll]);
  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(""), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (section !== "settings") return undefined;
    let active = true;
    api.get("/health")
      .then(({ data }) => { if (active) setBackendHealth(data); })
      .catch(() => { if (active) setBackendHealth({ status: "unavailable", message: "Backend health check failed." }); });
    return () => { active = false; };
  }, [section]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) =>
      `${p.name} ${p.brand || ""} ${p.category || ""}`
        .toLowerCase()
        .includes(search.toLowerCase())
    );
  }, [products, search]);
  const filteredOrders = useMemo(() => orders.filter((o) => `${o.order_id} ${o.customer_name || ""} ${o.status || ""}`.toLowerCase().includes(search.toLowerCase())), [orders, search]);
  const filteredCustomers = useMemo(() => customers.filter((customer) => `${customer.name} ${customer.email} ${customer.phone || ""}`.toLowerCase().includes(search.toLowerCase())), [customers, search]);
  const filteredPayments = useMemo(() => payments.filter((payment) => `${payment.order_id} ${payment.customer_name || ""} ${payment.method} ${payment.status} ${payment.transaction_id || ""}`.toLowerCase().includes(search.toLowerCase())), [payments, search]);
  const filteredCategories = useMemo(() => categories.filter((category) => `${category.name} ${category.description || ""}`.toLowerCase().includes(search.toLowerCase())), [categories, search]);
  const filteredReviews = useMemo(() => reviews.filter((review) => `${review.name} ${review.product} ${review.review}`.toLowerCase().includes(search.toLowerCase())), [reviews, search]);
  const filteredSales = useMemo(() => productSales.filter((product) => `${product.name} ${product.sales_speed}`.toLowerCase().includes(search.toLowerCase())), [productSales, search]);
  const salesById = useMemo(() => new Map(productSales.map((product) => [product.id, product])), [productSales]);
  const openNewProduct = () => { setEditingId(null); setForm(blankProduct); setModalOpen(true); };
  const openEditProduct = (product) => { setEditingId(product.id); setForm({ name: product.name || "", brand: product.brand || "", category: product.category || "", description: product.description || "", price: String(product.price ?? ""), discount_price: product.discount_price == null ? "" : String(product.discount_price), stock: String(product.stock ?? 0), image: product.image || "", pack_size: product.pack_size || "", is_active: product.is_active !== false, is_featured: Boolean(product.is_featured), is_trending: Boolean(product.is_trending), is_flash_sale: Boolean(product.is_flash_sale) }); setModalOpen(true); };
  const changeField = (e) => { const { name, value, type, checked } = e.target; setForm((old) => ({ ...old, [name]: type === "checkbox" ? checked : value })); };
  const saveProduct = async (e) => {
    e.preventDefault(); setSaving(true); setError("");
    // Explicit allow-list matches ProductCreate/ProductUpdate (extra=forbid) in FastAPI.
    const payload = { name: form.name.trim(), brand: form.brand.trim() || null, category: form.category.trim(), description: form.description.trim() || null, price: Number(form.price), discount_price: form.discount_price === "" ? null : Number(form.discount_price), stock: Number(form.stock), image: form.image.trim() || null, pack_size: form.pack_size.trim() || null, is_active: Boolean(form.is_active), is_featured: Boolean(form.is_featured), is_trending: Boolean(form.is_trending), is_flash_sale: Boolean(form.is_flash_sale) };
    try { if (editingId) await api.put(`/api/products/${editingId}`, payload); else await api.post("/api/products", payload); setModalOpen(false); setNotice(editingId ? "Product updated successfully" : "Product added successfully"); await loadAll(); }
    catch (err) { setError(getApiErrorMessage(err, "Could not save product. Check the entered values.")); }
    finally { setSaving(false); }
  };
  const saveCategory = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    const payload = {
      name: categoryForm.name.trim(),
      description: categoryForm.description.trim() || null,
      image: categoryForm.image.trim() || null,
    };
    try {
      if (editingCategoryId) {
        await api.put(`/api/categories/${editingCategoryId}`, payload);
        setNotice("Category updated.");
      } else {
        await api.post("/api/categories", payload);
        setNotice("Category added.");
      }
      setCategoryForm(blankCategory);
      setEditingCategoryId(null);
      await loadAll();
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not save this category."));
    } finally {
      setSaving(false);
    }
  };
  const deactivateCategory = async (category) => {
    try {
      await api.delete(`/api/categories/${category.id}`);
      setNotice(`${category.name} was removed from the store.`);
      await loadAll();
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not deactivate this category."));
    }
  };
  const activateCategory = async (category) => {
    try {
      await api.put(`/api/categories/${category.id}`, { is_active: true });
      setNotice(`${category.name} is active in the store.`);
      await loadAll();
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not activate this category."));
    }
  };
  const setCustomerActive = async (customer, isActive) => {
    try {
      await api.patch(`/api/admin/users/${customer.id}/status`, {
        is_active: isActive,
      });
      setNotice(`${customer.name}'s account is ${isActive ? "active" : "inactive"}.`);
      await loadAll();
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not update this customer account."));
    }
  };
  const editCategory = (category) => {
    setEditingCategoryId(category.id);
    setCategoryForm({
      name: category.name || "",
      description: category.description || "",
      image: category.image || "",
    });
  };
  const checkBackendHealth = async () => {
    try {
      const { data } = await api.get("/health");
      setBackendHealth(data);
    } catch (err) {
      setBackendHealth({
        status: "unavailable",
        message: getApiErrorMessage(err, "Backend health check failed."),
      });
    }
  };
  const removeProduct = (product) => setDeleteTarget(product);
  const confirmDeleteProduct = async () => { if (!deleteTarget) return; const target = deleteTarget; setDeleteTarget(null); try { await api.delete(`/api/products/${target.id}`); setProducts((list) => list.filter((p) => p.id !== target.id)); setNotice("Product deleted successfully"); } catch (err) { setError(getApiErrorMessage(err, "Could not delete product.")); } };
  const updateOrderStatus = async (order, status) => { try { await api.patch(`/api/admin/orders/${encodeURIComponent(order.order_id)}/status`, { status }); setNotice(`Order ${order.order_id} updated`); await loadAll(); } catch (err) { setError(getApiErrorMessage(err, "Could not update order status.")); } };
  const signOut = () => { logoutUser(); navigate("/admin/login", { replace: true }); };
  const metricCards = [
    { id: "users", label: "Total users", value: metrics.users_count ?? "—", icon: FiUsers, tone: "blue", breakdown: [{ label: "Active", value: metrics.active_users || 0 }, { label: "Inactive", value: metrics.inactive_users || 0 }] },
    { id: "orders", label: "Total orders", value: metrics.orders_count ?? "—", icon: FiShoppingCart, tone: "green", breakdown: metrics.orders_by_status || [] },
    { id: "products", label: "Active products", value: metrics.active_products ?? products.length, icon: FiPackage, tone: "violet", breakdown: [{ label: "Active", value: metrics.active_products ?? products.length }, { label: "Inactive", value: metrics.inactive_products || 0 }] },
    { id: "revenue", label: "Total revenue", value: money(metrics.gross_sales), icon: FiTrendingUp, tone: "amber", breakdown: (metrics.revenue_by_status || []).map((entry) => ({ ...entry, value: Number(entry.value) })) },
    { id: "stock", label: "Low stock products", value: metrics.low_stock_products ?? "—", icon: FiActivity, tone: "red", breakdown: [{ label: "Low stock", value: metrics.low_stock_products || 0 }, { label: "Healthy stock", value: metrics.healthy_stock_products || 0 }] },
  ];
  const selectedCard = metricCards.find((card) => card.id === selectedMetric);

  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar ${mobileOpen ? "is-mobile-open" : ""}`}>
        <div className="admin-sidebar-brand"><span className="admin-brand-mark"><FiPlus /></span><span><strong>MediKart</strong><small>OWNER CONSOLE</small></span><button className="admin-mobile-close" onClick={() => setMobileOpen(false)} aria-label="Close menu"><FiX /></button></div>
        <div className="admin-sidebar-caption">MANAGEMENT DASHBOARD</div>
        <nav className="admin-nav">{menu.map((group) => <div className="admin-nav-group" key={group.title}><p>{group.title}</p>{group.items.map(({ id, label, icon: Icon }) => <button key={id} className={`admin-nav-link ${section === id ? "active" : ""}`} onClick={() => { setSection(id); setSearch(""); setMobileOpen(false); }}><Icon /><span>{label}</span>{section === id && <span className="admin-nav-current" />}</button>)}</div>)}</nav>
        <div className="admin-sidebar-bottom"><div className="admin-sidebar-user"><span className="admin-avatar">{(user?.name || user?.username || "A").slice(0, 1).toUpperCase()}</span><span><strong>{user?.name || user?.username || "Administrator"}</strong><small>{user?.email || "Owner account"}</small></span></div><button className="admin-logout" onClick={signOut}><FiLogOut /> Sign out</button></div>
      </aside>
      {mobileOpen && <button className="admin-mobile-scrim" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />}
      <main className="admin-main">
        <header className="admin-topbar"><button className="admin-menu-toggle" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><FiMenu /></button><div className="admin-top-search"><FiSearch /><input aria-label="Search current section" placeholder={`Search ${section === "overview" ? "MediKart Admin" : section}…`} value={search} onChange={(e) => setSearch(e.target.value)} /></div><button className="admin-refresh" onClick={loadAll} disabled={loading}><FiRefreshCw /> <span>Refresh data</span></button><div className="admin-top-user"><span className="admin-avatar">{(user?.name || "A").slice(0, 1).toUpperCase()}</span><span>{user?.name || "Admin"}</span><FiChevronDown /></div></header>
        <div className="admin-content">
          <div className="admin-page-heading"><div><p className="admin-kicker">MEDIKART / OWNER</p><h1>{section === "overview" ? "Dashboard" : section === "products" ? "Product management" : section === "inventory" ? "Inventory & stock" : section === "orders" ? "Order management" : section === "deliveries" ? "Delivery management" : section === "customers" ? "Customer management" : section === "sales" ? "Product sales" : section === "messages" ? "Customer notifications" : section === "password-resets" ? "Password reset requests" : section === "reviews" ? "Product reviews" : section === "prescriptions" ? "Prescription reviews" : section[0].toUpperCase() + section.slice(1)}</h1><p>{section === "overview" ? "A clear view of your pharmacy business and daily operations." : `View and manage ${section} in your MediKart store.`}</p></div>
          </div>
          {error && <div className="admin-alert admin-alert-error" role="alert">{error}<button onClick={() => setError("")} aria-label="Dismiss"><FiX /></button></div>}
          {notice && <div className="admin-toast" role="status">{notice}<button onClick={() => setNotice("")} aria-label="Dismiss"><FiX /></button></div>}
          {loading && !products.length && section === "overview" ? <div className="admin-loading">Loading your store data…</div> : null}
          {section === "overview" && <>
            <section className="admin-metric-grid">{metricCards.map(({ id, label, value, icon: Icon, tone }) => <button type="button" className={`admin-metric ${selectedMetric === id ? "selected" : ""}`} key={id} onClick={() => setSelectedMetric(id)} aria-pressed={selectedMetric === id} aria-label={`${label}: ${value}. Show breakdown chart`} title="Click to view pie chart"><div className={`admin-metric-icon ${tone}`}><Icon /></div><div><p>{label}</p><strong>{value}</strong></div><span className="admin-metric-arrow"><FiChevronRight /></span></button>)}</section>
            {selectedCard && <section className="admin-section-surface admin-breakdown-section" aria-live="polite"><div className="admin-section-header"><div><h2>{selectedCard.label} breakdown</h2><p>Live totals from your MediKart database</p></div><span className="admin-subtle-label">Pie chart</span></div><PieBreakdown title={selectedCard.label} segments={selectedCard.breakdown} /></section>}
            <section className="admin-section-surface"><div className="admin-section-header"><div><h2><FiClipboard /> Recent orders</h2><p>Latest orders recorded in MediKart</p></div><button className="admin-text-btn" onClick={() => setSection("orders")}>View all <FiChevronRight /></button></div><OrderTable orders={orders.slice(0, 5)} onStatus={updateOrderStatus} compact /></section>
          </>}
          {(section === "products" || section === "inventory") && <section className="admin-section-surface"><div className="admin-section-header admin-products-heading"><div><h2>{section === "products" ? "All products" : "Stock levels"}</h2><p>{filteredProducts.length} products in the catalogue · changes update the store database</p></div><button className="admin-primary-btn" onClick={openNewProduct}><FiPlus /> Add product</button></div><ProductTable products={filteredProducts} salesById={salesById} onEdit={openEditProduct} onDelete={removeProduct} inventoryOnly={section === "inventory"} /></section>}
          {section === "sales" && <section className="admin-section-surface"><div className="admin-section-header"><div><h2>Sales pace by product</h2><p>Units sold in the last 30 days. Fast/normal/slow labels are relative to the product catalogue; products with no sales are slow.</p></div></div><ProductSalesTable products={filteredSales} /></section>}
          {section === "orders" && <section className="admin-section-surface"><div className="admin-section-header"><div><h2>All orders</h2><p>Review customer orders and update fulfilment status</p></div></div><OrderTable orders={filteredOrders} onStatus={updateOrderStatus} /></section>}
          {section === "deliveries" && <div className="admin-delivery-panel"><DeliveryDashboard /></div>}
          {section === "customers" && <section className="admin-section-surface"><div className="admin-section-header"><div><h2><FiUsers /> Store customers</h2><p>{filteredCustomers.length} customer accounts · activate or suspend customer access</p></div></div><CustomerTable customers={filteredCustomers} onSetActive={setCustomerActive} /></section>}
          {section === "messages" && <AdminMessages customers={customers.filter((customer) => customer.is_active)} />}
          {section === "password-resets" && <AdminPasswordResetRequests />}
          {section === "reviews" && <section className="admin-section-surface"><div className="admin-section-header"><div><h2><FiStar /> Customer product ratings</h2><p>{filteredReviews.length} customer reviews</p></div></div><ReviewTable reviews={filteredReviews} /></section>}
          {section === "prescriptions" && <AdminPrescriptions />}
          {section === "payments" && <section className="admin-section-surface"><div className="admin-section-header"><div><h2><FiCreditCard /> Payment records</h2><p>{filteredPayments.length} recorded payments · payment records are view-only</p></div></div><PaymentTable payments={filteredPayments} /></section>}
          {section === "categories" && <section className="admin-section-surface"><div className="admin-section-header"><div><h2><FiTag /> Store categories</h2><p>Changes are reflected in the customer catalogue.</p></div></div><form className="admin-category-form" onSubmit={saveCategory}><label className="admin-field">Category name<input value={categoryForm.name} onChange={(event) => setCategoryForm((current) => ({ ...current, name: event.target.value }))} required maxLength="100" /></label><label className="admin-field">Description<input value={categoryForm.description} onChange={(event) => setCategoryForm((current) => ({ ...current, description: event.target.value }))} /></label><label className="admin-field">Image URL<input value={categoryForm.image} onChange={(event) => setCategoryForm((current) => ({ ...current, image: event.target.value }))} maxLength="500" /></label><div className="admin-category-form-actions"><button className="admin-primary-btn" type="submit" disabled={saving}>{editingCategoryId ? "Save category" : "Add category"}</button>{editingCategoryId && <button className="admin-secondary-btn" type="button" onClick={() => { setEditingCategoryId(null); setCategoryForm(blankCategory); }}>Cancel edit</button>}</div></form><CategoryTable categories={filteredCategories} onEdit={editCategory} onDeactivate={deactivateCategory} onActivate={activateCategory} /></section>}
          {section === "settings" && <section className="admin-section-surface admin-settings-panel"><div className="admin-section-header"><div><h2><FiSettings /> Admin settings & system status</h2><p>Administrator account and live backend connection.</p></div></div><div className="admin-settings-grid"><article><span>Signed-in administrator</span><strong>{user?.name || user?.username || "Administrator"}</strong><small>{user?.email || "Admin account"}</small></article><article><span>Access level</span><strong>Administrator</strong><small>Protected admin workspace</small></article><article><span>Backend status</span><strong className={backendHealth?.status === "healthy" ? "admin-health-online" : backendHealth?.status ? "admin-health-offline" : ""}>{backendHealth?.status || "Checking…"}</strong><small>{backendHealth?.message || "Checking API and database connection."}</small></article></div><button className="admin-secondary-btn" type="button" onClick={checkBackendHealth}><FiRefreshCw /> Check backend connection</button></section>}
          <footer className="admin-footer">MediKart Owner Console <span>·</span> Secure administration</footer>
        </div>
      </main>
      {deleteTarget && <div className="admin-modal-backdrop"><section className="admin-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="admin-delete-title"><h2 id="admin-delete-title">Delete product?</h2><p>“{deleteTarget.name}” will be removed from the catalogue. This action cannot be undone.</p><div className="admin-modal-actions"><button className="admin-secondary-btn" onClick={() => setDeleteTarget(null)}>Cancel</button><button className="admin-danger-btn" onClick={confirmDeleteProduct}>Delete product</button></div></section></div>}
      {modalOpen && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setModalOpen(false); }}><section className="admin-product-modal" role="dialog" aria-modal="true" aria-labelledby="admin-product-modal-title"><header><div><p className="admin-kicker">CATALOGUE</p><h2 id="admin-product-modal-title">{editingId ? "Edit product" : "Add a product"}</h2><p>Enter the product details shown to customers.</p></div><button type="button" className="admin-icon-btn admin-modal-close" onClick={() => setModalOpen(false)} aria-label="Close">×</button></header><form onSubmit={saveProduct}><div className="admin-form-grid">
        <label className="admin-field admin-field-wide">Product name<input name="name" value={form.name} onChange={changeField} required maxLength="255" /></label><label className="admin-field">Brand<input name="brand" value={form.brand} onChange={changeField} maxLength="255" /></label><label className="admin-field">Category<input name="category" value={form.category} onChange={changeField} required maxLength="100" placeholder="e.g. Vitamins & Supplements" /></label><label className="admin-field">Selling price (₹)<input name="price" type="number" min="0" step="0.01" value={form.price} onChange={changeField} required /></label><label className="admin-field">Discount price (₹)<input name="discount_price" type="number" min="0" step="0.01" value={form.discount_price} onChange={changeField} placeholder="Optional" /></label><label className="admin-field">Stock quantity<input name="stock" type="number" min="0" step="1" value={form.stock} onChange={changeField} /></label><label className="admin-field admin-field-wide">Product image URL<input name="image" type="text" value={form.image} onChange={changeField} placeholder="Paste the existing image URL or /uploads path" /></label><div className="admin-image-preview admin-field-wide">{form.image || form.name.trim() ? <img src={getProductImage(form.image, form.name, form.category)} alt={`${form.name || "Product"} preview`} onError={(event) => handleProductImageError(event, form.name, form.category)} /> : <span className="admin-image-placeholder"><FiPackage aria-hidden="true" /></span>}<div><strong>Image preview</strong><small>{form.image ? "Keep the existing image URL when updating other product details." : form.name.trim() ? "Showing a matching catalog image when available." : "Add a product name or image URL to preview it."}</small></div></div><label className="admin-field admin-field-wide">Pack size<input name="pack_size" value={form.pack_size} onChange={changeField} /></label><label className="admin-field admin-field-wide">Description<textarea name="description" rows="3" value={form.description} onChange={changeField} /></label></div><div className="admin-check-row"><label><input type="checkbox" name="is_active" checked={form.is_active} onChange={changeField} /> Active in store</label><label><input type="checkbox" name="is_featured" checked={form.is_featured} onChange={changeField} /> Featured</label><label><input type="checkbox" name="is_trending" checked={form.is_trending} onChange={changeField} /> Trending</label><label><input type="checkbox" name="is_flash_sale" checked={form.is_flash_sale} onChange={changeField} /> Flash sale</label></div><div className="admin-modal-actions"><button type="button" className="admin-secondary-btn" onClick={() => setModalOpen(false)}>Cancel</button><button type="submit" className="admin-primary-btn" disabled={saving}>{saving ? "Saving…" : editingId ? "Save changes" : "Add product"}</button></div></form></section></div>}
    </div>
  );
}

function PieBreakdown({ title, segments }) {
  const colors = ["#14532d", "#64748b", "#94a3b8", "#cbd5e1", "#e2e8f0"];
  const positiveSegments = segments.filter((segment) => Number(segment.value) > 0);
  const total = positiveSegments.reduce(
    (sum, segment) => sum + Number(segment.value),
    0
  );
  let offset = 0;
  const gradient = positiveSegments.map((segment, index) => {
    const start = offset;
    offset += (Number(segment.value) / total) * 100;
    return `${colors[index % colors.length]} ${start}% ${offset}%`;
  }).join(", ");

  return (
    <div className="admin-pie-layout">
      {total > 0 ? (
        <div
          className="admin-pie-chart"
          role="img"
          aria-label={`${title} pie chart with a total of ${title === "Total revenue" ? money(total) : total}`}
          style={{ background: `conic-gradient(${gradient})` }}
        >
          <span>{title === "Total revenue" ? money(total) : total}</span>
        </div>
      ) : (
        <p className="admin-pie-empty">No data is available for this chart yet.</p>
      )}
      {total > 0 && (
        <ul className="admin-pie-legend" aria-label={`${title} chart values`}>
          {positiveSegments.map((segment, index) => (
            <li key={segment.label}>
              <span style={{ backgroundColor: colors[index % colors.length] }} />
              <span>{segment.label}</span>
              <strong>
                {title === "Total revenue" ? money(segment.value) : `${segment.value} (${((Number(segment.value) / total) * 100).toFixed(1)}%)`}
              </strong>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ProductTable({ products, salesById, onEdit, onDelete, inventoryOnly }) {
  return <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Rating</th><th>Stock</th><th>Sold (30 days)</th><th>Sales pace</th><th>Status</th>{!inventoryOnly && <th>Actions</th>}</tr></thead><tbody>{products.map((p) => {
    const sales = salesById.get(p.id);
    const pace = sales?.sales_speed || "Slow sale";
    return <tr key={p.id}><td><div className="admin-product-cell"><img src={getProductImage(p.image, p.name, p.category)} alt={p.name} onError={(event) => handleProductImageError(event, p.name, p.category)} /><span><strong>{p.name}</strong><small>{p.brand || `Product #${p.id}`}</small></span></div></td><td>{p.category || "—"}</td><td><strong>{money(p.discount_price ?? p.price)}</strong>{p.discount_price != null && <small className="admin-old-price">{money(p.price)}</small>}</td><td><span className="admin-rating">★ {Number(p.rating || 0).toFixed(1)} ({p.reviews || 0})</span></td><td><span className={`admin-stock ${p.stock <= 10 ? "low" : "in"}`}>{p.stock} units</span></td><td>{sales?.units_sold || 0}</td><td><span className={`admin-sales-pace ${pace.toLowerCase().replace(" ", "-")}`}>{pace}</span></td><td><span className={`admin-status ${p.is_active ? "active" : "inactive"}`}>{p.is_active ? "Active" : "Inactive"}</span></td>{!inventoryOnly && <td><div className="admin-row-actions"><button onClick={() => onEdit(p)} aria-label={`Edit ${p.name}`} title="Edit product"><FiEdit2 /><span>Edit</span></button><button className="danger" onClick={() => onDelete(p)} aria-label={`Delete ${p.name}`} title="Delete product"><FiTrash2 /><span>Delete</span></button></div></td>}</tr>;
  })}{!products.length && <tr><td colSpan={inventoryOnly ? 8 : 9} className="admin-empty">No matching products found.</td></tr>}</tbody></table></div>;
}
function ProductSalesTable({ products }) {
  return <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Product</th><th>Units sold</th><th>Orders containing product</th><th>Sales pace</th></tr></thead><tbody>{products.map((product) => <tr key={product.id}><td><div className="admin-product-cell"><img src={getProductImage(product.image, product.name, product.category)} alt={product.name} onError={(event) => handleProductImageError(event, product.name, product.category)} /><strong>{product.name}</strong></div></td><td>{product.units_sold}</td><td>{product.order_count}</td><td><span className={`admin-sales-pace ${product.sales_speed.toLowerCase().replace(" ", "-")}`}>{product.sales_speed}</span></td></tr>)}{!products.length && <tr><td colSpan="4" className="admin-empty">No sales data is available.</td></tr>}</tbody></table></div>;
}
function ReviewTable({ reviews }) {
  return <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Customer</th><th>Product</th><th>Rating</th><th>Review</th><th>Date</th></tr></thead><tbody>{reviews.map((review) => <tr key={review.id}><td>{review.name}</td><td>{review.product}</td><td><span className="admin-rating">★ {review.rating}/5</span></td><td>{review.review}</td><td>{formatOrderDate(review.created_at)}</td></tr>)}{!reviews.length && <tr><td colSpan="5" className="admin-empty">No customer product reviews yet.</td></tr>}</tbody></table></div>;
}
function CustomerTable({ customers, onSetActive }) {
  return <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Customer</th><th>Phone</th><th>Joined</th><th>Orders</th><th>Account</th><th>Access</th></tr></thead><tbody>{customers.map((customer) => <tr key={customer.id}><td><div className="admin-customer-cell"><strong>{customer.name}</strong><small>{customer.email}</small></div></td><td>{customer.phone || "—"}</td><td>{formatOrderDate(customer.created_at)}</td><td>{customer.orders_count}</td><td><span className={`admin-status ${customer.is_active ? "active" : "inactive"}`}>{customer.is_active ? "Active" : "Inactive"}</span></td><td><button className={`admin-secondary-btn admin-access-btn ${customer.is_active ? "is-suspend" : "is-activate"}`} onClick={() => onSetActive(customer, !customer.is_active)}>{customer.is_active ? "Suspend access" : "Restore access"}</button></td></tr>)}{!customers.length && <tr><td colSpan="6" className="admin-empty">No customer accounts match this search.</td></tr>}</tbody></table></div>;
}
function PaymentTable({ payments }) {
  return <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Order</th><th>Customer</th><th>Amount</th><th>Method</th><th>Transaction</th><th>Payment status</th><th>Payment date</th></tr></thead><tbody>{payments.map((payment) => <tr key={payment.id}><td><strong>{payment.order_id}</strong></td><td>{payment.customer_name || "—"}</td><td>{money(payment.amount)}</td><td>{payment.method}</td><td>{payment.transaction_id || "—"}</td><td><span className={`admin-status ${String(payment.status).toLowerCase()}`}>{payment.status}</span></td><td>{formatOrderDate(payment.created_at)}</td></tr>)}{!payments.length && <tr><td colSpan="7" className="admin-empty">No payment records yet. Payment records will appear here after customers check out.</td></tr>}</tbody></table></div>;
}
function CategoryTable({ categories, onEdit, onDeactivate, onActivate }) {
  return <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Category</th><th>Description</th><th>Image</th><th>Status</th><th>Actions</th></tr></thead><tbody>{categories.map((category) => <tr key={category.id}><td><strong>{category.name}</strong></td><td>{category.description || "—"}</td><td>{category.image ? <a href={category.image} target="_blank" rel="noreferrer">View image</a> : "—"}</td><td><span className={`admin-status ${category.is_active ? "active" : "inactive"}`}>{category.is_active ? "Active" : "Inactive"}</span></td><td><div className="admin-row-actions"><button onClick={() => onEdit(category)} aria-label={`Edit ${category.name}`}><FiEdit2 /><span>Edit</span></button>{category.is_active ? <button className="danger" onClick={() => onDeactivate(category)} aria-label={`Deactivate ${category.name}`}><FiTrash2 /><span>Deactivate</span></button> : <button onClick={() => onActivate(category)} aria-label={`Activate ${category.name}`}><FiPlus /><span>Activate</span></button>}</div></td></tr>)}{!categories.length && <tr><td colSpan="5" className="admin-empty">No categories found. Use the form above to add one.</td></tr>}</tbody></table></div>;
}
function OrderTable({ orders, onStatus, compact }) {
  return <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Order ID</th><th>Customer</th><th>Amount</th><th>Order date & time (IST)</th><th>Status</th><th>Update status</th></tr></thead><tbody>{orders.map((o) => <tr key={o.id}><td><strong>{o.order_id}</strong></td><td>{o.customer_name || `Customer #${o.user_id || "—"}`}</td><td>{money(o.total_amount)}</td><td>{formatOrderDate(o.created_at)}</td><td><span className={`admin-status ${String(o.status).toLowerCase()}`}>{o.status}</span></td><td><select aria-label={`Update status for ${o.order_id}`} value={o.status} onChange={(e) => onStatus(o, e.target.value)} disabled={["Delivered", "Cancelled"].includes(o.status)}><option value={o.status}>{o.status}</option>{({ "Order Confirmed": ["Processing", "Cancelled"], Pending: ["Processing", "Cancelled"], Processing: ["Shipped", "Cancelled"], Shipped: ["Delivered"] })[o.status]?.map((s) => <option key={s} value={s}>{s}</option>)}</select></td></tr>)}{!orders.length && <tr><td colSpan="6" className="admin-empty">{compact ? "No recent orders to display." : "No orders found."}</td></tr>}</tbody></table></div>;
}

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiActivity, FiBox, FiChevronDown, FiChevronRight, FiClipboard, FiCreditCard, FiDownload, FiEdit2, FiFileText, FiGrid, FiInfo, FiLock, FiLogOut, FiMail, FiMenu, FiMessageSquare, FiPackage, FiPlus, FiRefreshCw, FiSearch, FiSettings, FiShoppingBag, FiShoppingCart, FiStar, FiTag, FiTrash2, FiTrendingUp, FiTruck, FiUser, FiUsers, FiX } from "react-icons/fi";
import api, { getApiErrorMessage } from "../services/api";
import { getCurrentUser, logoutUser } from "../api/loginApi";
import DeliveryDashboard from "../admin/delivery/DeliveryDashboard";
import DeliveryRegister from "../admin/delivery/DeliveryRegister";
import VendorRestock from "../admin/vendor/VendorRestock";
import { ADMIN_NEXT_STATUSES } from "../admin/services/fulfilmentStatuses";
import AdminMessages from "../admin/AdminMessages";
import AdminProfile from "../admin/AdminProfile";
import AdminPasswordResetRequests from "../admin/AdminPasswordResetRequests";
import AdminPrescriptions from "../admin/AdminPrescriptions";
import { getProductImage, handleProductImageError, } from "../utils/productImage";
import { maskEmail, maskPhone } from "../utils/maskContactDetails";
import medicinesCategoryImage from "../assets/categories/medicines.jpg";
import healthcareCategoryImage from "../assets/categories/healthcare.png";
import vitaminsCategoryImage from "../assets/categories/vitamins.png";
import personalCareCategoryImage from "../assets/categories/personalcare.png";
import babyCareCategoryImage from "../assets/categories/babycare.png";
import medicalDevicesCategoryImage from "../assets/categories/medicaldevices.png";
import eyeCareCategoryImage from "../assets/categories/eye-care.png";
import premiumHealthcareCategoryImage from "../assets/categories/premium-healthcare.png";
import hairCareCategoryImage from "../assets/categories/hair-care.png";
import womensHealthCategoryImage from "../assets/categories/womencare.png";
import "./AdminPanel.css";
import "./AdminPanelCharts.css";

const blankProduct = { name: "", brand: "", category: "", description: "", price: "", discount_price: "", stock: "0", image: "", pack_size: "", expiry: "", delivery: "", return_policy: "", flash_sale_start: "", flash_sale_end: "", is_active: true, is_featured: false, is_trending: false, is_flash_sale: false };
const blankCategory = { name: "", description: "", image: "", show_on_home: true, show_in_shop: true };
const apiOrigin = (process.env.REACT_APP_API_URL || "http://127.0.0.1:8000")
  .replace(/\/api\/?$/i, "")
  .replace(/\/+$/, "");
const categoryImageFallbacks = {
  medicines: medicinesCategoryImage,
  healthcare: healthcareCategoryImage,
  vitamins: vitaminsCategoryImage,
  "vitamins & supplements": vitaminsCategoryImage,
  "personal care": personalCareCategoryImage,
  "baby care": babyCareCategoryImage,
  "medical devices": medicalDevicesCategoryImage,
  "eye care": eyeCareCategoryImage,
  "premium healthcare": premiumHealthcareCategoryImage,
  "hair care": hairCareCategoryImage,
  "women's health": womensHealthCategoryImage,
};
const getAdminAvatarUrl = (image) => {
  if (!image) return "";
  if (/^(https?:|data:|blob:)/i.test(image)) return image;
  const normalizedPath = image.replace(/\\/g, "/").replace(/^\.?\//, "");
  return `${apiOrigin}/${normalizedPath}`;
};
const handleCategoryImageError = (event, categoryName) => {
  const fallbackImage = categoryImageFallbacks[String(categoryName || "").trim().toLowerCase()];
  if (fallbackImage && event.currentTarget.src !== new URL(fallbackImage, window.location.href).href) {
    event.currentTarget.src = fallbackImage;
    return;
  }
  event.currentTarget.hidden = true;
};
const menu = [
  { title: "OVERVIEW", items: [{ id: "overview", label: "Dashboard", icon: FiGrid }] },
  { title: "STORE MANAGEMENT", items: [{ id: "products", label: "Products", icon: FiPackage }, { id: "inventory", label: "Inventory & stock", icon: FiBox }, { id: "sales", label: "Product Sales Analysis", icon: FiTrendingUp }, { id: "orders", label: "Orders", icon: FiShoppingCart }, { id: "vendor", label: "Vendor & Restock", icon: FiShoppingBag }, { id: "categories", label: "Categories", icon: FiTag }, { id: "payments", label: "Payments", icon: FiCreditCard }] },
  { title: "CUSTOMERS", items: [{ id: "customers", label: "Users", icon: FiUsers }, { id: "messages", label: "Notifications", icon: FiMessageSquare }, { id: "contact-inbox", label: "Contact messages", icon: FiMail }, { id: "password-resets", label: "Password reset requests", icon: FiLock }] },
  { title: "FULFILMENT", items: [{ id: "delivery-register", label: "Delivery Register", icon: FiUsers }, { id: "deliveries", label: "Delivery Management", icon: FiTruck }] },
  { title: "SYSTEM", items: [{ id: "profile", label: "Admin profile", icon: FiUser }, { id: "reviews", label: "Product reviews", icon: FiStar }, { id: "prescriptions", label: "Prescriptions", icon: FiFileText }, { id: "settings", label: "Settings", icon: FiSettings }] },
];
const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const DEFAULT_SALES_THRESHOLDS = { fast: 100, moderate: 30, slow: 5 };
const SALES_THRESHOLDS_STORAGE_KEY = "medikart-admin-sales-thresholds";
const classifySales = (units, thresholds) => {
  if (units >= thresholds.fast) return "Fast sale";
  if (units >= thresholds.moderate) return "Moderate sale";
  if (units >= thresholds.slow) return "Slow sale";
  return "Rarely selling";
};
const getLifetimeUnitsSold = (product) => Math.max(
  0,
  Number(product.total_stock ?? (Number(product.stock || 0) + Number(product.lifetime_units_sold || 0)))
  - Number(product.stock || 0)
);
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
const toDateTimeLocal = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
const escapeXml = (value) =>
  Array.from(String(value ?? ""))
    .filter((character) => {
      const code = character.charCodeAt(0);
      return code === 9 || code === 10 || code === 13 || code >= 32;
    })
    .join("")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
const downloadInventoryExcel = (products, salesById) => {
  const headers = [
    "Sr. No.", "Product", "Brand", "Category", "Price", "Discount price",
    "Total stock", "Stock", "Lifetime sold", "Sales pace",
    "Status", "Pack size", "Expiry", "Delivery", "Return policy", "Description",
  ];
  const rows = [
    headers,
    ...products.map((product, index) => {
      const sales = salesById.get(product.id);
      return [
        index + 1,
        product.name,
        product.brand,
        product.category,
        product.price,
        product.discount_price,
        sales?.total_stock ?? ((product.stock || 0) + (sales?.lifetime_units_sold || 0)),
        product.stock,
        sales?.lifetime_units_sold || 0,
        sales?.sales_speed || "Rarely selling",
        product.is_active ? "Active" : "Inactive",
        product.pack_size,
        product.expiry,
        product.delivery,
        product.return_policy,
        product.description,
      ];
    }),
  ];
  const spreadsheetRows = rows.map((row) =>
    `<Row>${row.map((value) => {
      const type = typeof value === "number" && Number.isFinite(value) ? "Number" : "String";
      return `<Cell><Data ss:Type="${type}">${escapeXml(value)}</Data></Cell>`;
    }).join("")}</Row>`
  ).join("");
  const workbook = `<?xml version="1.0" encoding="UTF-8"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Inventory"><Table>${spreadsheetRows}</Table></Worksheet></Workbook>`;
  const blob = new Blob([workbook], { type: "application/vnd.ms-excel;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `medikart-inventory-${new Date().toISOString().slice(0, 10)}.xls`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
};

export default function AdminPanel() {
  const navigate = useNavigate();
  const adminMainRef = useRef(null);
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
  const [inventorySort, setInventorySort] = useState("fast-to-slow");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [salesThresholds, setSalesThresholds] = useState(DEFAULT_SALES_THRESHOLDS);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(blankProduct);
  const [categoryForm, setCategoryForm] = useState(blankCategory);
  const [selectedCatalogImage, setSelectedCatalogImage] = useState(null);
  const [catalogImagePreview, setCatalogImagePreview] = useState("");
  const [catalogImageConfirmed, setCatalogImageConfirmed] = useState(false);
  const [catalogImageError, setCatalogImageError] = useState("");
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [backendHealth, setBackendHealth] = useState(null);
  const [saving, setSaving] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [contactMessages, setContactMessages] = useState([]);
  const [pendingDeliveryCount, setPendingDeliveryCount] = useState(0);
  const [dismissedNavBadges, setDismissedNavBadges] = useState({});
  const [contactMessagesError, setContactMessagesError] = useState("");
  const [selectedProduct, setSelectedProduct] = useState(null);

  useEffect(() => {
    try {
      const savedThresholds = window.localStorage.getItem(SALES_THRESHOLDS_STORAGE_KEY);
      if (!savedThresholds) return;
      const parsed = JSON.parse(savedThresholds);
      if (
        Number.isInteger(parsed.fast)
        && Number.isInteger(parsed.moderate)
        && Number.isInteger(parsed.slow)
        && parsed.fast > parsed.moderate
        && parsed.moderate > parsed.slow
        && parsed.slow > 0
      ) {
        setSalesThresholds(parsed);
      } else {
        setError("Saved sales thresholds are invalid. Default thresholds are being used.");
      }
    } catch (storageError) {
      setError(getApiErrorMessage(storageError, "Saved sales thresholds could not be loaded."));
    }
  }, []);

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
      if (!active) return;
      if (!current?.is_admin) {
        logoutUser();
        navigate("/admin/login", { replace: true });
        return;
      }
      setUser({
        ...current,
        name: current.name || current.full_name || current.username || "",
      });
    }).catch(() => {
      if (active) {
        logoutUser();
        navigate("/admin/login", { replace: true });
      }
    });
    return () => { active = false; };
  }, [navigate]);
  useEffect(() => { if (user?.is_admin) loadAll(); }, [user, loadAll]);
  const loadContactMessages = useCallback(async () => {
    try {
      const { data } = await api.get("/api/admin/contact/messages");
      setContactMessages(Array.isArray(data) ? data : []);
      setContactMessagesError("");
    } catch (requestError) {
      setContactMessagesError(getApiErrorMessage(
        requestError,
        "Could not load contact messages."
      ));
    }
  }, []);
  useEffect(() => {
    if (!user?.is_admin) return undefined;

    loadContactMessages();
    const loadPendingRequests = async () => {
      try {
        const { data } = await api.get("/api/admin/deliveries/registrations", { params: { status: "Pending" } });
        setPendingDeliveryCount(Array.isArray(data) ? data.length : 0);
      } catch (_) {
        setPendingDeliveryCount(0);
      }
    };
    loadPendingRequests();
    const intervalId = window.setInterval(() => {
      loadContactMessages();
      loadPendingRequests();
    }, 30000);
    return () => window.clearInterval(intervalId);
  }, [loadContactMessages, user?.email, user?.id, user?.is_admin]);
  useEffect(() => {
    if (!user?.is_admin || !["products", "inventory", "sales"].includes(section)) return undefined;
    let active = true;
    const refreshInventorySales = async () => {
      try {
        const [productResult, salesResult] = await Promise.all([
          api.get("/api/products/admin/all"),
          api.get("/api/admin/product-sales", {
            params: { window_days: 30 },
          }),
        ]);
        if (active) {
          if (Array.isArray(productResult.data)) {
            setProducts(productResult.data);
          }
          if (Array.isArray(salesResult.data.products)) {
            setProductSales(salesResult.data.products);
          }
        }
      } catch (requestError) {
        if (active) {
          setError(getApiErrorMessage(
            requestError,
            "Could not refresh product stock, sold quantities, and sales pace."
          ));
        }
      }
    };

    refreshInventorySales();
    const intervalId = window.setInterval(refreshInventorySales, 10000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [section, user?.is_admin]);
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

  const categoryOptions = useMemo(() => {
    const names = [...categories.map((category) => category.name), ...products.map((product) => product.category)];
    const uniqueNames = new Map();
    names.forEach((name) => {
      const trimmedName = String(name || "").trim();
      if (trimmedName && !uniqueNames.has(trimmedName.toLowerCase())) {
        uniqueNames.set(trimmedName.toLowerCase(), trimmedName);
      }
    });
    return [...uniqueNames.values()];
  }, [categories, products]);
  const filteredProducts = useMemo(() => {
    return products.filter((p) =>
      (categoryFilter === "all" || String(p.category || "").trim().toLowerCase() === categoryFilter.toLowerCase())
      &&
      `${p.name} ${p.brand || ""} ${p.category || ""}`
        .toLowerCase()
        .includes(search.toLowerCase())
    );
  }, [categoryFilter, products, search]);
  const filteredOrders = useMemo(() => orders.filter((o) => `${o.order_id} ${o.customer_name || ""} ${o.status || ""}`.toLowerCase().includes(search.toLowerCase())), [orders, search]);
  const filteredCustomers = useMemo(() => customers.filter((customer) => `${customer.name} ${customer.email} ${customer.phone || ""}`.toLowerCase().includes(search.toLowerCase())), [customers, search]);
  const filteredPayments = useMemo(() => payments.filter((payment) => `${payment.order_id} ${payment.customer_name || ""} ${payment.method} ${payment.status} ${payment.transaction_id || ""}`.toLowerCase().includes(search.toLowerCase())), [payments, search]);
  const filteredCategories = useMemo(() => categories.filter((category) => `${category.name} ${category.description || ""}`.toLowerCase().includes(search.toLowerCase())), [categories, search]);
  const filteredReviews = useMemo(() => reviews.filter((review) => `${review.name} ${review.product} ${review.review}`.toLowerCase().includes(search.toLowerCase())), [reviews, search]);
  const classifiedProductSales = useMemo(() => productSales.map((product) => ({
    ...product,
    sales_speed: classifySales(getLifetimeUnitsSold(product), salesThresholds),
  })), [productSales, salesThresholds]);
  const salesById = useMemo(() => new Map(classifiedProductSales.map((product) => [product.id, product])), [classifiedProductSales]);
  const saveSalesThresholds = (thresholds) => {
    try {
      window.localStorage.setItem(SALES_THRESHOLDS_STORAGE_KEY, JSON.stringify(thresholds));
      setSalesThresholds(thresholds);
      setNotice("Product sales thresholds saved.");
    } catch (storageError) {
      setError(getApiErrorMessage(storageError, "Sales thresholds could not be saved in this browser."));
    }
  };
  const sortedInventoryProducts = useMemo(() => {
    const getUnitsSold = (product) => getLifetimeUnitsSold(salesById.get(product.id) || product);
    const getPaceRank = (product) => {
      const sales = salesById.get(product.id);
      if (getUnitsSold(product) === 0) return 4;
      if (sales?.sales_speed === "Fast sale") return 0;
      if (sales?.sales_speed === "Moderate sale") return 1;
      if (sales?.sales_speed === "Slow sale") return 2;
      return 3;
    };
    return [...filteredProducts].sort((a, b) => {
      if (inventorySort === "product-number-asc") {
        return Number(a.id) - Number(b.id);
      }
      const aUnits = getUnitsSold(a);
      const bUnits = getUnitsSold(b);
      if ((aUnits === 0) !== (bUnits === 0)) return aUnits === 0 ? 1 : -1;

      if (inventorySort === "most-sold" && aUnits !== bUnits) return bUnits - aUnits;
      if (inventorySort === "least-sold" && aUnits !== bUnits) return aUnits - bUnits;

      const paceDifference = inventorySort === "slow-to-fast"
        ? getPaceRank(b) - getPaceRank(a)
        : getPaceRank(a) - getPaceRank(b);
      if (paceDifference !== 0) return paceDifference;
      if (aUnits !== bUnits) return bUnits - aUnits;
      return String(a.name || "").localeCompare(String(b.name || ""));
    });
  }, [filteredProducts, inventorySort, salesById]);
  const resetCatalogImage = (image = "", confirmed = false) => {
    if (catalogImagePreview.startsWith("blob:")) URL.revokeObjectURL(catalogImagePreview);
    setSelectedCatalogImage(null);
    setCatalogImagePreview(image ? getAdminAvatarUrl(image) : "");
    setCatalogImageConfirmed(confirmed);
    setCatalogImageError("");
  };
  const changeCatalogImageUrl = (value, setter) => {
    if (catalogImagePreview.startsWith("blob:")) URL.revokeObjectURL(catalogImagePreview);
    setSelectedCatalogImage(null);
    setCatalogImagePreview(value ? getAdminAvatarUrl(value) : "");
    setCatalogImageConfirmed(false);
    setCatalogImageError("");
    setter((current) => ({ ...current, image: value }));
  };
  const chooseCatalogImage = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
      setCatalogImageError("Please select a JPG, PNG, or WebP photo.");
      event.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setCatalogImageError("Please select an image smaller than 5 MB.");
      event.target.value = "";
      return;
    }
    if (catalogImagePreview.startsWith("blob:")) URL.revokeObjectURL(catalogImagePreview);
    setSelectedCatalogImage(file);
    setCatalogImagePreview(URL.createObjectURL(file));
    setCatalogImageConfirmed(false);
    setCatalogImageError("");
  };
  const confirmCatalogImage = (accepted) => {
    setCatalogImageConfirmed(accepted);
    if (!accepted) {
      if (catalogImagePreview.startsWith("blob:")) URL.revokeObjectURL(catalogImagePreview);
      setSelectedCatalogImage(null);
      setCatalogImagePreview("");
      setCatalogImageError("Please select another photo or enter a different image URL.");
      // The caller clears the corresponding URL field when rejecting.
    }
  };
  const uploadCatalogImageIfNeeded = async () => {
    if (!selectedCatalogImage) return null;
    const body = new FormData();
    body.append("file", selectedCatalogImage);
    const { data } = await api.post("/api/uploads/catalog-image", body, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data.image_url;
  };
  const openNewProduct = () => { resetCatalogImage(); setEditingId(null); setForm(blankProduct); setModalOpen(true); };
  const openEditProduct = (product) => { resetCatalogImage(product.image || "", Boolean(product.image)); setEditingId(product.id); setForm({ name: product.name || "", brand: product.brand || "", category: product.category || "", description: product.description || "", price: String(product.price ?? ""), discount_price: product.discount_price == null ? "" : String(product.discount_price), stock: String(product.stock ?? 0), image: product.image || "", pack_size: product.pack_size || "", expiry: product.expiry || "", delivery: product.delivery || "", return_policy: product.return_policy || "", flash_sale_start: toDateTimeLocal(product.flash_sale_start), flash_sale_end: toDateTimeLocal(product.flash_sale_end), is_active: product.is_active !== false, is_featured: Boolean(product.is_featured), is_trending: Boolean(product.is_trending), is_flash_sale: Boolean(product.is_flash_sale) }); setModalOpen(true); };
  const changeField = (e) => { const { name, value, type, checked } = e.target; setForm((old) => ({ ...old, [name]: type === "checkbox" ? checked : value })); };
  const saveProduct = async (e) => {
    e.preventDefault();
    if (!catalogImagePreview || !catalogImageConfirmed) { setCatalogImageError("Please select a photo and confirm that it is correct before submitting."); return; }
    setSaving(true); setError("");
    // Explicit allow-list matches ProductCreate/ProductUpdate (extra=forbid) in FastAPI.
    const payload = { name: form.name.trim(), brand: form.brand.trim() || null, category: form.category.trim(), description: form.description.trim() || null, price: Number(form.price), discount_price: form.discount_price === "" ? null : Number(form.discount_price), ...(editingId ? {} : { stock: 0 }), image: form.image.trim() || null, pack_size: form.pack_size.trim() || null, expiry: form.expiry.trim() || null, delivery: form.delivery.trim() || null, return_policy: form.return_policy.trim() || null, flash_sale_start: form.flash_sale_start ? new Date(form.flash_sale_start).toISOString() : null, flash_sale_end: form.flash_sale_end ? new Date(form.flash_sale_end).toISOString() : null, is_active: Boolean(form.is_active), is_featured: Boolean(form.is_featured), is_trending: Boolean(form.is_trending), is_flash_sale: Boolean(form.is_flash_sale) };
    try { const uploadedImage = await uploadCatalogImageIfNeeded(); if (uploadedImage) payload.image = uploadedImage; if (editingId) await api.put(`/api/products/${editingId}`, payload); else await api.post("/api/products", payload); window.dispatchEvent(new CustomEvent("medikart:products-updated")); setModalOpen(false); setNotice(editingId ? "Product updated successfully" : "Product added successfully"); await loadAll(); }
    catch (err) { setError(getApiErrorMessage(err, "Could not save product. Check the entered values.")); }
    finally { setSaving(false); }
  };
  const saveCategory = async (event) => {
    event.preventDefault();
    if (!catalogImagePreview || !catalogImageConfirmed) { setCatalogImageError("Please select a photo and confirm that it is correct before submitting."); return; }
    setSaving(true);
    setError("");
    const payload = {
      name: categoryForm.name.trim(),
      description: categoryForm.description.trim() || null,
      image: categoryForm.image.trim() || null,
      show_on_home: Boolean(categoryForm.show_on_home),
      show_in_shop: Boolean(categoryForm.show_in_shop),
    };
    try {
      const uploadedImage = await uploadCatalogImageIfNeeded();
      if (uploadedImage) payload.image = uploadedImage;
      if (editingCategoryId) {
        await api.put(`/api/categories/${editingCategoryId}`, payload);
        setNotice("Category updated.");
      } else {
        await api.post("/api/categories", payload);
        setNotice("Category added.");
      }
      resetCatalogImage();
      setCategoryForm(blankCategory);
      setEditingCategoryId(null);
      setCategoryModalOpen(false);
      setCategoryFilter("all");
      window.dispatchEvent(new Event("categoriesUpdated"));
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
      window.dispatchEvent(new Event("categoriesUpdated"));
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
    resetCatalogImage(category.image || "", Boolean(category.image));
    setEditingCategoryId(category.id);
    setCategoryModalOpen(true);
    setCategoryForm({
      name: category.name || "",
      description: category.description || "",
      image: category.image || "",
      show_on_home: category.show_on_home !== false,
      show_in_shop: category.show_in_shop !== false,
    });
  };
  const closeCategoryEditor = () => {
    setEditingCategoryId(null);
    setCategoryModalOpen(false);
    setCategoryForm(blankCategory);
    resetCatalogImage();
  };
  const openNewCategory = () => {
    setEditingCategoryId(null);
    setCategoryForm(blankCategory);
    resetCatalogImage();
    setCategoryModalOpen(true);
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
  const confirmDeleteProduct = async () => { if (!deleteTarget) return; const target = deleteTarget; setDeleteTarget(null); try { await api.delete(`/api/products/${target.id}`); setProducts((list) => list.filter((p) => p.id !== target.id)); window.dispatchEvent(new CustomEvent("medikart:products-updated")); setNotice("Product deleted successfully"); } catch (err) { setError(getApiErrorMessage(err, "Could not delete product.")); } };
  const updateOrderStatus = async (order, status) => { try { await api.patch(`/api/admin/orders/${encodeURIComponent(order.order_id)}/status`, { status }); setNotice(`Order ${order.order_id} updated`); await loadAll(); } catch (err) { setError(getApiErrorMessage(err, "Could not update order status.")); } };
  const signOut = () => { logoutUser(); navigate("/", { replace: true }); };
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
        <nav className="admin-nav">{menu.map((group) => <div className="admin-nav-group" key={group.title}><p>{group.title}</p>{group.items.map(({ id, label, icon: Icon }) => <button key={id} className={`admin-nav-link ${section === id ? "active" : ""}`} onClick={() => { setSection(id); setSearch(""); setMobileOpen(false); adminMainRef.current?.scrollTo({ top: 0, behavior: "smooth" }); }}><Icon /><span>{label}</span>{(id === "delivery-register" && pendingDeliveryCount > 0 && !dismissedNavBadges[id]) || (id === "contact-inbox" && contactMessages.length > 0 && !dismissedNavBadges[id]) ? <span role="button" tabIndex={0} aria-label="Dismiss notification count" onClick={(event) => { event.stopPropagation(); setDismissedNavBadges((old) => ({ ...old, [id]: true })); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.stopPropagation(); setDismissedNavBadges((old) => ({ ...old, [id]: true })); } }} className="admin-nav-count">{id === "delivery-register" ? pendingDeliveryCount : contactMessages.length}</span> : null}{section === id && <span className="admin-nav-current" />}</button>)}</div>)}</nav>
        <div className="admin-sidebar-bottom"><div className="admin-sidebar-user"><span className="admin-avatar">{user?.profile_image ? <img src={getAdminAvatarUrl(user.profile_image)} alt="" /> : (user?.name || user?.username || "A").slice(0, 1).toUpperCase()}</span><span><strong>{user?.name || user?.username || "Administrator"}</strong><small>{user?.email ? maskEmail(user.email) : "Owner account"}</small></span></div><button className="admin-logout" onClick={signOut}><FiLogOut /> Sign out</button></div>
      </aside>
      {mobileOpen && <button className="admin-mobile-scrim" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />}
      <main className="admin-main" ref={adminMainRef}>
        <header className="admin-topbar"><button className="admin-menu-toggle" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><FiMenu /></button><div className="admin-top-search"><FiSearch /><input aria-label="Search current section" placeholder={`Search ${section === "overview" ? "MediKart Admin" : section}…`} value={search} onChange={(e) => setSearch(e.target.value)} /></div><button className="admin-refresh" onClick={loadAll} disabled={loading}><FiRefreshCw /> <span>Refresh data</span></button><div className="admin-top-user"><span className="admin-avatar">{user?.profile_image ? <img src={getAdminAvatarUrl(user.profile_image)} alt="" /> : (user?.name || "A").slice(0, 1).toUpperCase()}</span><span>{user?.name || "Admin"}</span><FiChevronDown /></div></header>
        <div className="admin-content">
          <div className="admin-page-heading"><div><p className="admin-kicker">MEDIKART / OWNER</p><h1>{section === "overview" ? "Dashboard" : section === "products" ? "Product management" : section === "inventory" ? "Inventory & stock" : section === "orders" ? "Order management" : section === "deliveries" ? "Delivery management" : section === "vendor" ? "Vendor & Restock Management" : section === "delivery-register" ? "Delivery Register" : section === "customers" ? "Customer management" : section === "sales" ? "Product Sales Analysis" : section === "messages" ? "Customer notifications" : section === "contact-inbox" ? "Contact messages" : section === "password-resets" ? "Password reset requests" : section === "profile" ? "Admin profile" : section === "reviews" ? "Product reviews" : section === "prescriptions" ? "Prescription reviews" : section[0].toUpperCase() + section.slice(1)}</h1><p>{section === "overview" ? "A clear view of your pharmacy business and daily operations." : section === "contact-inbox" ? "Messages submitted by customers from the Contact page." : section === "delivery-register" ? "Review and approve delivery person registration requests." : `View and manage ${section} in your MediKart store.`}</p></div>
          </div>
          {error && <div className="admin-alert admin-alert-error" role="alert">{error}<button onClick={() => setError("")} aria-label="Dismiss"><FiX /></button></div>}
          {notice && <div className="admin-toast" role="status">{notice}<button onClick={() => setNotice("")} aria-label="Dismiss"><FiX /></button></div>}
          {loading && !products.length && section === "overview" ? <div className="admin-loading">Loading your store data…</div> : null}
          {section === "overview" && <>
            <section className="admin-metric-grid">{metricCards.map(({ id, label, value, icon: Icon, tone }) => <button type="button" className={`admin-metric ${selectedMetric === id ? "selected" : ""}`} key={id} onClick={() => setSelectedMetric(id)} aria-pressed={selectedMetric === id} aria-label={`${label}: ${value}. Show breakdown chart`} title="Click to view pie chart"><div className={`admin-metric-icon ${tone}`}><Icon /></div><div><p>{label}</p><strong>{value}</strong></div><span className="admin-metric-arrow"><FiChevronRight /></span></button>)}</section>
            {selectedCard && <section className="admin-section-surface admin-breakdown-section" aria-live="polite"><div className="admin-section-header"><div><h2>{selectedCard.label} breakdown</h2><p>Live totals from your MediKart database</p></div><span className="admin-subtle-label">Pie chart</span></div><PieBreakdown title={selectedCard.label} segments={selectedCard.breakdown} /></section>}
            <section className="admin-section-surface"><div className="admin-section-header"><div><h2><FiClipboard /> Recent orders</h2><p>Latest orders recorded in MediKart</p></div><button className="admin-text-btn" onClick={() => setSection("orders")}>View all <FiChevronRight /></button></div><OrderTable orders={orders.slice(0, 5)} onStatus={updateOrderStatus} compact /></section>
          </>}
          {(section === "products" || section === "inventory") && <section className="admin-section-surface"><div className={`admin-section-header admin-products-heading ${section === "inventory" ? "admin-inventory-heading" : ""}`}><div><h2>{section === "products" ? "All products" : "Stock levels"}</h2><p>{section === "inventory" ? `${filteredProducts.length} products` : `${filteredProducts.length} products in the catalogue`}</p></div><div className="admin-inventory-controls">{section === "inventory" && <label className="admin-inventory-sort">Sort by sales pace<select aria-label="Sort inventory by sales pace" value={inventorySort} onChange={(event) => setInventorySort(event.target.value)}><option value="fast-to-slow">Fast to slow</option><option value="slow-to-fast">Slow to fast</option><option value="most-sold">Most units sold</option><option value="least-sold">Least units sold</option><option value="product-number-asc">ascending</option></select></label>}<label className="admin-inventory-sort">Filter by category<select aria-label={`Filter ${section === "inventory" ? "inventory" : "products"} by category`} value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="all">All categories</option>{categoryOptions.map((category) => <option key={category} value={category}>{category}</option>)}</select></label>{section === "inventory" ? <button className="admin-secondary-btn" type="button" onClick={() => downloadInventoryExcel(sortedInventoryProducts, salesById)} disabled={!sortedInventoryProducts.length}><FiDownload /> Download Excel</button> : <button className="admin-primary-btn" onClick={openNewProduct}><FiPlus /> Add product</button>}</div></div><ProductTable products={section === "inventory" ? sortedInventoryProducts : filteredProducts} salesById={salesById} onView={setSelectedProduct} onEdit={openEditProduct} onDelete={removeProduct} inventoryOnly={section === "inventory"} /></section>}
          {section === "sales" && <ProductSalesAnalysis products={classifiedProductSales.filter((product) => categoryFilter === "all" || String(product.category || "").trim().toLowerCase() === categoryFilter.toLowerCase())} search={search} thresholds={salesThresholds} onSaveThresholds={saveSalesThresholds} categoryFilter={categoryFilter} onCategoryFilter={setCategoryFilter} categoryOptions={categoryOptions} />}
          {section === "orders" && <section className="admin-section-surface"><div className="admin-section-header"><div><h2>All orders</h2><p>Review customer orders and update fulfilment status</p></div></div><OrderTable orders={filteredOrders} onStatus={updateOrderStatus} /></section>}
          {section === "deliveries" && <div className="admin-delivery-panel"><DeliveryDashboard /></div>}
          {section === "vendor" && <VendorRestock />}
          {section === "delivery-register" && <DeliveryRegister />}
          {section === "customers" && <section className="admin-section-surface"><div className="admin-section-header"><div><h2><FiUsers /> Store customers</h2><p>{filteredCustomers.length} customer accounts · activate or suspend customer access</p></div></div><CustomerTable customers={filteredCustomers} onSetActive={setCustomerActive} /></section>}
          {section === "messages" && <AdminMessages customers={customers.filter((customer) => customer.is_active)} />}
          {section === "contact-inbox" && <section className="admin-section-surface"><div className="admin-section-header"><div><h2><FiMail /> Customer messages</h2><p>{contactMessages.length} latest messages · refreshes automatically every 30 seconds</p></div><button className="admin-secondary-btn" type="button" onClick={loadContactMessages}>Refresh</button></div>{contactMessagesError && <p className="admin-alert admin-alert-error" role="alert">{contactMessagesError}</p>}{contactMessages.length === 0 ? <p className="admin-inbox-empty">No customer messages have been received yet.</p> : <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Received</th><th>Customer</th><th>Email</th><th>Phone</th><th>Message</th></tr></thead><tbody>{contactMessages.filter((message) => `${message.name} ${message.email} ${message.phone} ${message.message}`.toLowerCase().includes(search.toLowerCase())).map((message) => <tr key={message.id}><td>{formatOrderDate(message.created_at)}</td><td>{message.name}</td><td>{maskEmail(message.email)}</td><td>{maskPhone(message.phone)}</td><td className="admin-contact-message">{message.message}</td></tr>)}</tbody></table></div>}</section>}
          {section === "password-resets" && <AdminPasswordResetRequests />}
          {section === "profile" && <AdminProfile backendStatus={backendHealth?.status} onProfileUpdated={(updatedProfile) => setUser((current) => ({ ...current, ...updatedProfile }))} />}
          {section === "reviews" && <section className="admin-section-surface"><div className="admin-section-header"><div><h2><FiStar /> Customer product ratings</h2><p>{filteredReviews.length} customer reviews</p></div></div><ReviewTable reviews={filteredReviews} /></section>}
          {section === "prescriptions" && <AdminPrescriptions products={products} />}
          {section === "payments" && <section className="admin-section-surface"><div className="admin-section-header"><div><h2><FiCreditCard /> Payment records</h2><p>{filteredPayments.length} recorded payments · payment records are view-only</p></div></div><PaymentTable payments={filteredPayments} /></section>}
          {section === "categories" && <section className="admin-section-surface"><div className="admin-section-header"><div><h2><FiTag /> Store categories</h2><p>Changes are reflected in the customer catalogue.</p></div><button className="admin-primary-btn" type="button" onClick={openNewCategory}><FiPlus /> Add category</button></div><CategoryTable categories={filteredCategories} onEdit={editCategory} onView={setSelectedCategory} onDeactivate={deactivateCategory} onActivate={activateCategory} /></section>}
          {section === "settings" && (
            <section className="admin-section-surface admin-settings-panel">
              <header className="admin-section-header">
                <div>
                  <h2><FiSettings /> Admin settings &amp; system status</h2>
                  <p>Administrator account and live backend connection.</p>
                </div>
              </header>
              <div className="admin-settings-grid">
                <article>
                  <span className="admin-settings-icon"><FiUser /></span>
                  <div>
                    <span className="admin-settings-label">Signed-in administrator</span>
                    <strong>{user?.name || user?.username || "Administrator"}</strong>
                    <small>{user?.email ? maskEmail(user.email) : "Admin account"}</small>
                  </div>
                </article>
                <article>
                  <span className="admin-settings-icon"><FiLock /></span>
                  <div>
                    <span className="admin-settings-label">Access level</span>
                    <strong>Administrator</strong>
                    <small>Protected admin workspace</small>
                  </div>
                </article>
                <article>
                  <span className="admin-settings-icon"><FiActivity /></span>
                  <div>
                    <span className="admin-settings-label">Backend status</span>
                    <strong
                      aria-live="polite"
                      className={backendHealth?.status === "healthy" ? "admin-health-online" : backendHealth?.status ? "admin-health-offline" : ""}
                    >
                      {backendHealth?.status || "Checking…"}
                    </strong>
                    <small>{backendHealth?.message || "Checking API and database connection."}</small>
                  </div>
                </article>
              </div>
              <div className="admin-settings-actions">
                <button className="admin-secondary-btn" type="button" onClick={checkBackendHealth}>
                  <FiRefreshCw /> Check backend connection
                </button>
              </div>
            </section>
          )}
          <footer className="admin-footer">MediKart Owner Console <span>·</span> Secure administration</footer>
        </div>
      </main>
      {selectedProduct && <ProductDetailsModal product={selectedProduct} onClose={() => setSelectedProduct(null)} />}
      {selectedCategory && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedCategory(null); }}><section className="admin-confirm-modal admin-category-view-modal" role="dialog" aria-modal="true"><button className="admin-icon-btn admin-modal-close" onClick={() => setSelectedCategory(null)} aria-label="Close">×</button><h2>{selectedCategory.name}</h2>{(selectedCategory.image || categoryImageFallbacks[String(selectedCategory.name || "").toLowerCase()]) && <img src={selectedCategory.image ? getAdminAvatarUrl(selectedCategory.image) : categoryImageFallbacks[String(selectedCategory.name || "").toLowerCase()]} alt={selectedCategory.name} />}<p>{selectedCategory.description || "No description provided."}</p><p><strong>Status:</strong> {selectedCategory.is_active ? "Active" : "Inactive"}</p><p><strong>Products:</strong> {products.filter((product) => String(product.category || "").toLowerCase() === String(selectedCategory.name || "").toLowerCase()).length}</p><button className="admin-secondary-btn" onClick={() => setSelectedCategory(null)}>Close</button></section></div>}

      {deleteTarget && <div className="admin-modal-backdrop"><section className="admin-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="admin-delete-title"><h2 id="admin-delete-title">Delete product?</h2><p>“{deleteTarget.name}” will be removed from the catalogue. This action cannot be undone.</p><div className="admin-modal-actions"><button className="admin-secondary-btn" onClick={() => setDeleteTarget(null)}>Cancel</button><button className="admin-danger-btn" onClick={confirmDeleteProduct}>Delete product</button></div></section></div>}
      {categoryModalOpen && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeCategoryEditor(); }}><section className="admin-product-modal admin-category-modal" role="dialog" aria-modal="true" aria-labelledby="admin-category-modal-title"><header><div><p className="admin-kicker">STORE CATEGORIES</p><h2 id="admin-category-modal-title">{editingCategoryId !== null ? "Edit category" : "Add category"}</h2><p>{editingCategoryId !== null ? "Update the category details and image." : "Add a category to your customer catalogue."}</p></div><button type="button" className="admin-icon-btn admin-modal-close" onClick={closeCategoryEditor} aria-label="Close">×</button></header><form onSubmit={saveCategory}><div className="admin-form-grid"><label className="admin-field admin-field-wide">Category name<input value={categoryForm.name} onChange={(event) => setCategoryForm((current) => ({ ...current, name: event.target.value }))} required maxLength="100" /></label><label className="admin-field admin-field-wide">Description<textarea rows="3" value={categoryForm.description} onChange={(event) => setCategoryForm((current) => ({ ...current, description: event.target.value }))} /></label><label className="admin-field admin-field-wide">Image URL<input value={categoryForm.image} onChange={(event) => changeCatalogImageUrl(event.target.value, setCategoryForm)} placeholder="Paste an image URL" maxLength="500" /></label><label className="admin-field admin-field-wide">Or select photo from your device<input type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseCatalogImage} /></label>
        <div className="admin-field-wide admin-category-visibility"><label className="admin-toggle-row"><span>Show on Home page</span><input type="checkbox" role="switch" checked={categoryForm.show_on_home} onChange={(event) => setCategoryForm((current) => ({ ...current, show_on_home: event.target.checked }))} /></label><label className="admin-toggle-row"><span>Show in Shop by Category page</span><input type="checkbox" role="switch" checked={categoryForm.show_in_shop} onChange={(event) => setCategoryForm((current) => ({ ...current, show_in_shop: event.target.checked }))} /></label></div><div className="admin-image-preview admin-field-wide">{catalogImagePreview ? <img src={catalogImagePreview} alt="Selected category preview" onLoad={() => setCatalogImageError("")} onError={() => { setCatalogImageConfirmed(false); setCatalogImageError("This photo could not be loaded. Please choose another photo or check the URL."); }} /> : <span className="admin-image-placeholder"><FiTag aria-hidden="true" /></span>}<div><strong>Category image preview</strong><small>{catalogImagePreview ? "Check that this is the correct photo before submitting." : "Please enter an image URL or select a photo."}</small></div></div>{catalogImageError && <p className="admin-image-confirm-error admin-field-wide" role="alert">{catalogImageError}</p>}{catalogImagePreview && <div className="admin-image-confirm admin-field-wide"><strong>Is this photo correct? Please confirm before submitting.</strong><div><button type="button" className="admin-primary-btn" onClick={() => confirmCatalogImage(true)}>Yes, use this photo</button><button type="button" className="admin-secondary-btn" onClick={() => { confirmCatalogImage(false); setCategoryForm((current) => ({ ...current, image: "" })); }}>No, select another</button></div><small>{catalogImageConfirmed ? "Photo confirmed. You can submit the category." : "Please select Yes or choose another photo."}</small></div>}</div><div className="admin-modal-actions"><button type="button" className="admin-secondary-btn" onClick={closeCategoryEditor}>Cancel</button><button type="submit" className="admin-primary-btn" disabled={saving}>{saving ? "Saving…" : editingCategoryId !== null ? "Save category" : "Add category"}</button></div></form></section></div>}
      {modalOpen && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setModalOpen(false); }}><section className="admin-product-modal" role="dialog" aria-modal="true" aria-labelledby="admin-product-modal-title"><header><div><p className="admin-kicker">CATALOGUE</p><h2 id="admin-product-modal-title">{editingId ? "Edit product" : "Add a product"}</h2><p>Enter the product details shown to customers.</p></div><button type="button" className="admin-icon-btn admin-modal-close" onClick={() => setModalOpen(false)} aria-label="Close">×</button></header><form onSubmit={saveProduct}><div className="admin-form-grid">
        <label className="admin-field admin-field-wide">Product name<input name="name" value={form.name} onChange={changeField} required maxLength="255" /></label>
        <label className="admin-field">Brand<input name="brand" value={form.brand} onChange={changeField} maxLength="255" /></label>
        <label className="admin-field">Category<select name="category" value={form.category} onChange={changeField} required><option value="">Select category</option>{categories.filter((item) => item.is_active !== false).map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}</select></label>
        <label className="admin-field">Selling price (₹)<input name="price" type="number" min="0" step="0.01" value={form.price} onChange={changeField} required /></label>
        <label className="admin-field">Discount price (₹)<input name="discount_price" type="number" min="0" step="0.01" value={form.discount_price} onChange={changeField} placeholder="Optional" /></label>
        <div className="admin-field"><strong>Stock quantity</strong><p className="admin-help-text">Stock is supplied through Vendor &amp; Restock after the vendor accepts and delivers the requested quantity.</p></div>
        <label className="admin-field admin-field-wide">Product image URL<input name="image" type="text" value={form.image} onChange={(event) => changeCatalogImageUrl(event.target.value, (updater) => setForm((current) => updater(current)))} placeholder="Paste an image URL" /></label><label className="admin-field admin-field-wide">Or select photo from your device<input type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseCatalogImage} /></label>
        <div className="admin-image-preview admin-field-wide">{catalogImagePreview ? <img src={catalogImagePreview} alt="Selected product preview" onLoad={() => setCatalogImageError("")} onError={() => { setCatalogImageConfirmed(false); setCatalogImageError("This photo could not be loaded. Please choose another photo or check the URL."); }} /> : <span className="admin-image-placeholder"><FiPackage aria-hidden="true" /></span>}<div><strong>Image preview</strong><small>{catalogImagePreview ? "Check that this is the correct photo before submitting." : "Please enter an image URL or select a photo."}</small></div></div>{catalogImageError && <p className="admin-image-confirm-error admin-field-wide" role="alert">{catalogImageError}</p>}{catalogImagePreview && <div className="admin-image-confirm admin-field-wide"><strong>Is this photo correct? Please confirm before submitting.</strong><div><button type="button" className="admin-primary-btn" onClick={() => confirmCatalogImage(true)}>Yes, use this photo</button><button type="button" className="admin-secondary-btn" onClick={() => { confirmCatalogImage(false); setForm((current) => ({ ...current, image: "" })); }}>No, select another</button></div><small>{catalogImageConfirmed ? "Photo confirmed. You can submit the product." : "Please select Yes or choose another photo."}</small></div>}
        <label className="admin-field">Pack size<input name="pack_size" value={form.pack_size} onChange={changeField} /></label>
        <label className="admin-field">Expiry<input name="expiry" value={form.expiry} onChange={changeField} /></label>
        <label className="admin-field">Delivery information<input name="delivery" value={form.delivery} onChange={changeField} /></label>
        <label className="admin-field">Return policy<input name="return_policy" value={form.return_policy} onChange={changeField} /></label>
        <label className="admin-field">Flash sale starts<input name="flash_sale_start" type="datetime-local" value={form.flash_sale_start} onChange={changeField} /></label>
        <label className="admin-field">Flash sale ends<input name="flash_sale_end" type="datetime-local" value={form.flash_sale_end} onChange={changeField} /></label>
        <label className="admin-field admin-field-wide">Description<textarea name="description" rows="3" value={form.description} onChange={changeField} /></label>
      </div>
        <div className="admin-check-row"><label><input type="checkbox" name="is_active" checked={form.is_active} onChange={changeField} /> Active in store</label><label><input type="checkbox" name="is_featured" checked={form.is_featured} onChange={changeField} /> Featured</label><label><input type="checkbox" name="is_trending" checked={form.is_trending} onChange={changeField} /> Trending</label><label><input type="checkbox" name="is_flash_sale" checked={form.is_flash_sale} onChange={changeField} /> Flash sale</label></div>
        <div className="admin-modal-actions"><button type="button" className="admin-secondary-btn" onClick={() => setModalOpen(false)}>Cancel</button><button type="submit" className="admin-primary-btn" disabled={saving}>{saving ? "Saving…" : editingId ? "Save changes" : "Add product"}</button></div>
      </form></section></div>}
    </div>
  );
}

function PieBreakdown({ title, segments, colors: customColors }) {
  const colors = customColors || [
    "#2563eb",
    "#f97316",
    "#16a34a",
    "#9333ea",
    "#dc2626",
    "#0891b2",
    "#db2777",
    "#ca8a04",
  ];
  const positiveSegments = segments.filter((segment) => Number(segment.value) > 0);
  const total = positiveSegments.reduce(
    (sum, segment) => sum + Number(segment.value),
    0
  );
  let offset = 0;
  const chartSegments = positiveSegments.map((segment, index) => {
    const startAngle = (offset / total) * 360;
    offset += Number(segment.value);
    const endAngle = (offset / total) * 360;
    return {
      ...segment,
      color: colors[index % colors.length],
      startAngle,
      endAngle,
    };
  });
  const gradient = chartSegments
    .map(({ color, startAngle, endAngle }) =>
      `${color} ${(startAngle / 360) * 100}% ${(endAngle / 360) * 100}%`
    )
    .join(", ");
  return (
    <div className="admin-pie-layout">
      {total > 0 ? (
        <div className="admin-pie-visual">
          <div
            className="admin-pie-chart"
            role="img"
            aria-label={`${title} pie chart with a total of ${title === "Total revenue" ? money(total) : total}`}
            style={{ background: `conic-gradient(${gradient})` }}
          >
            <span>{title === "Total revenue" ? money(total) : total}</span>
          </div>
        </div>
      ) : (
        <p className="admin-pie-empty">No data is available for this chart yet.</p>
      )}
      {total > 0 && (
        <ul className="admin-pie-legend" aria-label={`${title} chart values`}>
          {chartSegments.map((segment) => (
            <li key={segment.label}>
              <span style={{ backgroundColor: segment.color }} />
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

function ProductTable({ products, salesById, onView, onEdit, onDelete, inventoryOnly = false }) {
  const columnCount = inventoryOnly ? 8 : 7;
  return <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Product</th><th>Category</th><th>Price</th>{inventoryOnly && <th>Total stock</th>}<th>Stock</th>{inventoryOnly && <th>Lifetime sold</th>}<th>Sales pace</th><th>Status</th>{!inventoryOnly && <th>Actions</th>}</tr></thead><tbody>{products.map((p) => {
    const sales = salesById.get(p.id);
    const pace = sales?.sales_speed || "Rarely selling";
    return <tr key={p.id}><td><div className="admin-product-cell"><img src={getProductImage(p.image, p.name, p.category)} alt={p.name} onError={(event) => handleProductImageError(event, p.name, p.category)} /><span><strong>{p.name}</strong><small>{p.brand || `Sr. No. ${p.id}`}</small></span></div></td><td>{p.category || "—"}</td><td><strong>{money(p.discount_price ?? p.price)}</strong>{p.discount_price != null && <small className="admin-old-price">{money(p.price)}</small>}</td>{inventoryOnly && <td>{sales?.total_stock ?? (Number(p.stock || 0) + (sales?.lifetime_units_sold || 0))}</td>}<td><span className={`admin-stock ${p.stock <= 10 ? "low" : "in"}`}>{p.stock} units</span></td>{inventoryOnly && <td>{getLifetimeUnitsSold(sales || p)}</td>}<td><span className={`admin-sales-pace ${pace.toLowerCase().replace(" ", "-")}`}>{pace}</span></td><td><span className={`admin-status ${p.is_active ? "active" : "inactive"}`}>{p.is_active ? "Active" : "Inactive"}</span></td>{!inventoryOnly && <td><div className="admin-row-actions"><button onClick={() => onView(p)} aria-label={`View details for ${p.name}`} title="View product details"><FiInfo /><span>Info</span></button><button onClick={() => onEdit(p)} aria-label={`Edit ${p.name}`} title="Edit product"><FiEdit2 /><span>Edit</span></button><button className="danger" onClick={() => onDelete(p)} aria-label={`Delete ${p.name}`} title="Delete product"><FiTrash2 /><span>Delete</span></button></div></td>}</tr>;
  })}{!products.length && <tr><td colSpan={columnCount} className="admin-empty">No matching products found.</td></tr>}</tbody></table></div>;
}

function ProductDetailsModal({ product, onClose }) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const details = [
    ["Sr. No.", product.id],
    ["Name", product.name],
    ["Brand", product.brand],
    ["Category", product.category],
    ["Description", product.description],
    ["Price", money(product.price)],
    ["Discount price", product.discount_price == null ? null : money(product.discount_price)],
    ["Discount percentage", product.discount_percentage == null ? null : `${product.discount_percentage}%`],
    ["Stock", product.stock == null ? null : `${product.stock} units`],
    ["Pack size", product.pack_size],
    ["Expiry", product.expiry],
    ["Delivery", product.delivery],
    ["Return policy", product.return_policy],
    ["Rating", product.rating],
    ["Reviews", product.reviews],
    ["Status", product.is_active ? "Active" : "Inactive"],
    ["Featured", product.is_featured ? "Yes" : "No"],
    ["Trending", product.is_trending ? "Yes" : "No"],
    ["Flash sale", product.is_flash_sale ? "Yes" : "No"],
    ["Flash sale starts", product.flash_sale_start ? formatOrderDate(product.flash_sale_start) : null],
    ["Flash sale ends", product.flash_sale_end ? formatOrderDate(product.flash_sale_end) : null],
    ["Created at", product.created_at ? formatOrderDate(product.created_at) : null],
    ["Updated at", product.updated_at ? formatOrderDate(product.updated_at) : null],
  ];

  return (
    <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="admin-product-modal admin-product-details-modal" role="dialog" aria-modal="true" aria-labelledby="admin-product-details-title">
        <header>
          <div><p className="admin-kicker">CATALOGUE</p><h2 id="admin-product-details-title">Product details</h2><p>Complete information saved for this product.</p></div>
          <button type="button" className="admin-icon-btn admin-modal-close" onClick={onClose} aria-label="Close product details"><FiX /></button>
        </header>
        <div className="admin-product-details-content">
          <img className="admin-product-details-image" src={getProductImage(product.image, product.name, product.category)} alt={product.name || "Product"} onError={(event) => handleProductImageError(event, product.name, product.category)} />
          <dl className="admin-product-details-grid">
            {details.map(([label, value]) => <div key={label} className={label === "Description" || label === "Return policy" ? "admin-product-detail-wide" : ""}><dt>{label}</dt><dd>{value == null || value === "" ? "Not available" : value}</dd></div>)}
          </dl>
        </div>
      </section>
    </div>
  );
}
function ProductSalesAnalysis({
  products,
  search,
  thresholds,
  onSaveThresholds,
  categoryFilter,
  onCategoryFilter,
  categoryOptions,
}) {
  const [tableSearch, setTableSearch] = useState("");
  const [classificationFilter, setClassificationFilter] = useState("all");
  const [sortBy, setSortBy] = useState("lifetime_units_sold-desc");
  const classifications = ["Fast sale", "Moderate sale", "Slow sale", "Rarely selling"];
  const classificationCounts = classifications.map((classification) => ({
    label: classification.replace(" sale", "").replace(" selling", ""),
    value: products.filter((product) => product.sales_speed === classification).length,
  }));
  const searchTerm = `${search} ${tableSearch}`.trim().toLowerCase();
  const filteredProducts = products
    .filter((product) => (
      (classificationFilter === "all" || product.sales_speed === classificationFilter)
      && `${product.name} ${product.category || ""} ${product.brand || ""}`.toLowerCase().includes(searchTerm)
    ))
    .sort((left, right) => {
      if (sortBy === "name-asc") return String(left.name || "").localeCompare(String(right.name || ""));
      if (sortBy === "stock-asc") return Number(left.stock || 0) - Number(right.stock || 0);
      if (sortBy === "last_purchase_date-desc") {
        return new Date(right.last_purchase_date || 0) - new Date(left.last_purchase_date || 0);
      }
      const match = sortBy.match(/^(units_sold_7d|lifetime_units_sold)-(desc|asc)$/);
      if (match) {
        const difference = Number(right[match[1]] || 0) - Number(left[match[1]] || 0);
        return match[2] === "asc" ? -difference : difference;
      }
      return String(left.name || "").localeCompare(String(right.name || ""));
    });

  return (
    <div className="admin-sales-analysis">
      <section className="admin-section-surface">
        <div className="admin-section-header">
          <div>
            <h2><FiTrendingUp /> Live sales analytics</h2>
            <p>Product sales classifications refresh every 10 seconds while this section is open.</p>
          </div>
        </div>
        <div className="admin-sales-summary">
          {classifications.map((classification) => (
            <article key={classification} className={`admin-sales-summary-card ${classification.toLowerCase().replace(" ", "-")}`}>
              <span>{classification}</span>
              <strong>{products.filter((product) => product.sales_speed === classification).length}</strong>
              <small>products</small>
            </article>
          ))}
        </div>
        <div className="admin-sales-distribution">
          <div>
            <h3>Sales distribution</h3>
            <p>Products classified by lifetime units sold, calculated as total stock minus current stock.</p>
          </div>
          <PieBreakdown
            title="Sales distribution"
            segments={classificationCounts}
            colors={["#16834f", "#1761b3", "#98600b", "#b33b3b"]}
          />
        </div>
        <SalesThresholdSettings thresholds={thresholds} onSave={onSaveThresholds} />
      </section>

      <section className="admin-section-surface">
        <div className="admin-section-header admin-sales-table-heading">
          <div><h2>Product performance</h2></div>
          <div className="admin-sales-table-controls">
            <label className="admin-sales-search"><FiSearch /><input aria-label="Search sales analysis products" placeholder="Search products" value={tableSearch} onChange={(event) => setTableSearch(event.target.value)} /></label>
            <label className="admin-inventory-sort">Classification<select aria-label="Filter by sales classification" value={classificationFilter} onChange={(event) => setClassificationFilter(event.target.value)}><option value="all">All classifications</option>{classifications.map((classification) => <option key={classification} value={classification}>{classification}</option>)}</select></label>
            <label className="admin-inventory-sort">Filter by category<select aria-label="Filter sales analysis by category" value={categoryFilter} onChange={(event) => onCategoryFilter(event.target.value)}><option value="all">All categories</option>{categoryOptions.map((category) => <option key={category} value={category}>{category}</option>)}</select></label>
            <label className="admin-inventory-sort">Sort by<select aria-label="Sort product sales analysis" value={sortBy} onChange={(event) => setSortBy(event.target.value)}><option value="lifetime_units_sold-desc">Lifetime sold: high to low</option><option value="lifetime_units_sold-asc">Lifetime sold: low to high</option><option value="units_sold_7d-desc">7-day sales: high to low</option><option value="stock-asc">Stock: low to high</option><option value="last_purchase_date-desc">Last purchase: newest</option><option value="name-asc">Product name</option></select></label>
          </div>
        </div>
        <div className="admin-table-scroll">
          <table className="admin-table admin-sales-analysis-table">
            <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Lifetime sold</th><th>Stock</th><th>Classification</th></tr></thead>
            <tbody>{filteredProducts.map((product) => {
              const stock = Number(product.stock || 0);
              return (
                <tr key={product.id}>
                  <td><div className="admin-product-cell"><img src={getProductImage(product.image, product.name, product.category)} alt={product.name} onError={(event) => handleProductImageError(event, product.name, product.category)} /><strong>{product.name}</strong></div></td>
                  <td>{product.category || "—"}</td>
                  <td>{money(product.price)}</td>
                  <td>{getLifetimeUnitsSold(product)}</td>
                  <td>{stock}</td>
                  <td><span className={`admin-sales-pace ${product.sales_speed.toLowerCase().replace(" ", "-")}`}>{product.sales_speed}</span></td>
                </tr>
              );
            })}{!filteredProducts.length && <tr><td colSpan="6" className="admin-empty">No products match this search and classification filter.</td></tr>}</tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function SalesThresholdSettings({ thresholds, onSave }) {
  const [draft, setDraft] = useState(thresholds);
  const [error, setError] = useState("");

  useEffect(() => setDraft(thresholds), [thresholds]);

  const submit = (event) => {
    event.preventDefault();
    if (
      !Number.isInteger(draft.fast)
      || !Number.isInteger(draft.moderate)
      || !Number.isInteger(draft.slow)
      || draft.fast <= draft.moderate
      || draft.moderate <= draft.slow
      || draft.slow < 1
    ) {
      setError("Enter whole numbers where Fast > Moderate > Slow ≥ 1.");
      return;
    }
    setError("");
    onSave(draft);
  };

  return (
    <details className="admin-sales-thresholds">
      <summary>Configure sales classifications</summary>
      <form onSubmit={submit}>
        <p>Thresholds use lifetime units sold (total stock minus current stock). Values are saved in this browser.</p>
        {error && <span className="admin-sales-threshold-error" role="alert">{error}</span>}
        <div className="admin-sales-threshold-fields">
          <label>Fast selling from<input type="number" min="2" step="1" value={draft.fast} onChange={(event) => setDraft((current) => ({ ...current, fast: event.target.value === "" ? "" : Number(event.target.value) }))} /> units</label>
          <label>Moderate selling from<input type="number" min="2" step="1" value={draft.moderate} onChange={(event) => setDraft((current) => ({ ...current, moderate: event.target.value === "" ? "" : Number(event.target.value) }))} /> units</label>
          <label>Slow selling from<input type="number" min="1" step="1" value={draft.slow} onChange={(event) => setDraft((current) => ({ ...current, slow: event.target.value === "" ? "" : Number(event.target.value) }))} /> units</label>
        </div>
        <div className="admin-sales-threshold-actions"><span>Rarely selling: 0 to {Math.max(0, Number(draft.slow) - 1)} units</span><button className="admin-primary-btn" type="submit">Save thresholds</button></div>
      </form>
    </details>
  );
}
function ReviewTable({ reviews }) {
  return <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Customer</th><th>Product</th><th>Rating</th><th>Review</th><th>Date</th></tr></thead><tbody>{reviews.map((review) => <tr key={review.id}><td>{review.name}</td><td>{review.product}</td><td><span className="admin-rating">★ {review.rating}/5</span></td><td>{review.review}</td><td>{formatOrderDate(review.created_at)}</td></tr>)}{!reviews.length && <tr><td colSpan="5" className="admin-empty">No customer product reviews yet.</td></tr>}</tbody></table></div>;
}
function CustomerTable({ customers, onSetActive }) {
  return <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Customer</th><th>Phone</th><th>Joined</th><th>Orders</th><th>Account</th><th>Access</th></tr></thead><tbody>{customers.map((customer) => <tr key={customer.id}><td><div className="admin-customer-cell"><strong>{customer.name}</strong><small>{maskEmail(customer.email)}</small></div></td><td>{maskPhone(customer.phone)}</td><td>{formatOrderDate(customer.created_at)}</td><td>{customer.orders_count}</td><td><span className={`admin-status ${customer.is_active ? "active" : "inactive"}`}>{customer.is_active ? "Active" : "Inactive"}</span></td><td><button className={`admin-secondary-btn admin-access-btn ${customer.is_active ? "is-suspend" : "is-activate"}`} onClick={() => onSetActive(customer, !customer.is_active)}>{customer.is_active ? "Suspend access" : "Restore access"}</button></td></tr>)}{!customers.length && <tr><td colSpan="6" className="admin-empty">No customer accounts match this search.</td></tr>}</tbody></table></div>;
}
function PaymentTable({ payments }) {
  return <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Order</th><th>Customer</th><th>Amount</th><th>Method</th><th>Transaction</th><th>Payment status</th><th>Payment date</th></tr></thead><tbody>{payments.map((payment) => <tr key={payment.id}><td><strong>{payment.order_id}</strong></td><td>{payment.customer_name || "—"}</td><td>{money(payment.amount)}</td><td>{payment.method}</td><td>{payment.transaction_id || "—"}</td><td><span className={`admin-status ${String(payment.status).toLowerCase()}`}>{payment.status}</span></td><td>{formatOrderDate(payment.created_at)}</td></tr>)}{!payments.length && <tr><td colSpan="7" className="admin-empty">No payment records yet. Payment records will appear here after customers check out.</td></tr>}</tbody></table></div>;
}
function CategoryTable({ categories, onEdit, onView, onDeactivate, onActivate }) {
  return <div className="admin-table-scroll"><table className="admin-table">
    <thead><tr><th>Category</th><th>Image</th><th>Status</th><th>Actions</th></tr></thead>
    <tbody>{categories.map((category) => {
      const fallbackImage = categoryImageFallbacks[String(category.name || "").trim().toLowerCase()];
      const imageSource = category.image ? getAdminAvatarUrl(category.image) : fallbackImage;
      return <tr key={category.id}>
        <td><strong>{category.name}</strong></td>
        <td><span className="admin-category-image-cell"><FiTag aria-hidden="true" />{imageSource && <img className="admin-category-thumbnail" src={imageSource} alt={category.name} onError={(event) => handleCategoryImageError(event, category.name)} />}</span></td>
        <td><span className={`admin-status ${category.is_active ? "active" : "inactive"}`}>{category.is_active ? "Active" : "Inactive"}</span></td>
        <td><div className="admin-row-actions">
          <button type="button" onClick={() => onView(category)}><FiInfo /><span>View</span></button>
          <button type="button" onClick={() => onEdit(category)}><FiEdit2 /><span>Edit</span></button>
          {category.is_active ? <button type="button" className="danger" onClick={() => onDeactivate(category)}><FiTrash2 /><span>Remove</span></button> : <button type="button" onClick={() => onActivate(category)}><FiPlus /><span>Restore</span></button>}
        </div></td>
      </tr>;
    })}
      {!categories.length && <tr><td colSpan="4" className="admin-empty">No categories found. Use Add category to create one.</td></tr>}</tbody>
  </table></div>;
}
function OrderTable({ orders, onStatus, compact }) {
  return <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Order ID</th><th>Customer</th><th>Amount</th><th>Order date & time (IST)</th><th>Status</th><th>Update status</th></tr></thead><tbody>{orders.map((o) => <tr key={o.id}><td><strong>{o.order_id}</strong></td><td>{o.customer_name || `Customer #${o.user_id || "—"}`}</td><td>{money(o.total_amount)}</td><td>{formatOrderDate(o.created_at)}</td><td><span className={`admin-status ${String(o.status).toLowerCase()}`}>{o.status}</span></td><td><select aria-label={`Update status for ${o.order_id}`} value={o.status} onChange={(e) => onStatus(o, e.target.value)} disabled={(ADMIN_NEXT_STATUSES[o.status] || []).length === 0}><option value={o.status}>{o.status}</option>{(ADMIN_NEXT_STATUSES[o.status] || []).map((s) => <option key={s} value={s}>{s}</option>)}</select></td></tr>)}{!orders.length && <tr><td colSpan="6" className="admin-empty">{compact ? "No recent orders to display." : "No orders found."}</td></tr>}</tbody></table></div>;
}

import { useEffect, useState } from "react";
import api from "../../services/api";
import "./AdminProducts.css";

const emptyProduct = {
  name: "",
  brand: "",
  category: "",
  description: "",
  price: "",
  discount_price: "",
  rating: "0",
  image: "",
  stock: "0",
  is_active: true,
  is_featured: false,
  is_trending: false,
  is_flash_sale: false,
  flash_sale_start: "",
  flash_sale_end: "",
};

const toDateTimeLocal = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
};

const toApiDateTime = (value) => (value ? new Date(value).toISOString() : null);

function ToggleField({ label, checked, onChange, description }) {
  return (
    <label className="admin-products__toggle-field">
      <span className="admin-products__toggle-copy">
        <strong>{label}</strong>
        {description && <small>{description}</small>}
      </span>
      <input type="checkbox" checked={checked} onChange={onChange} />
      <span className="admin-products__switch" aria-hidden="true" />
    </label>
  );
}

export default function AdminProducts() {
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(emptyProduct);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadProducts = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/api/products/admin/all");
      setProducts(Array.isArray(data) ? data : []);
      setError("");
    } catch (requestError) {
      setError(
        requestError.response?.data?.detail ||
        "Could not load products. Sign in with an administrator account and check the API server."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const updateField = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(emptyProduct);
  };

  const submitProduct = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    if (form.is_flash_sale) {
      if (!form.discount_price || Number(form.discount_price) >= Number(form.price)) {
        setError("For Flash Sale, enter a sale price lower than the regular price.");
        setSaving(false);
        return;
      }
      if (!form.flash_sale_start || !form.flash_sale_end) {
        setError("Select both Flash Sale start and end date/time.");
        setSaving(false);
        return;
      }
      if (new Date(form.flash_sale_end) <= new Date(form.flash_sale_start)) {
        setError("Flash Sale end must be after its start.");
        setSaving(false);
        return;
      }
    }

    const payload = {
      ...form,
      price: Number(form.price),
      discount_price: form.discount_price === "" ? null : Number(form.discount_price),
      rating: Number(form.rating || 0),
      // New products always start at 0 stock. Stock is only ever added
      // through the Vendor & Restock flow, where the admin records how
      // many units a vendor delivered. Only an existing product being
      // edited can have its stock value sent through directly.
      stock: editingId ? Number(form.stock || 0) : 0,
      image: form.image.trim() || null,
      flash_sale_start: form.is_flash_sale ? toApiDateTime(form.flash_sale_start) : null,
      flash_sale_end: form.is_flash_sale ? toApiDateTime(form.flash_sale_end) : null,
    };

    try {
      if (editingId) {
        await api.put(`/api/products/${editingId}`, payload);
      } else {
        await api.post("/api/products", payload);
      }
      await loadProducts();
      window.dispatchEvent(new CustomEvent("medikart:products-updated"));
      setSuccess(
        editingId
          ? "Product updated. Home-page product sections have been refreshed."
          : "Product added. Home-page product sections have been refreshed."
      );
      resetForm();
    } catch (requestError) {
      setError(requestError.response?.data?.detail || "Could not save product.");
    } finally {
      setSaving(false);
    }
  };

  const editProduct = (product) => {
    setEditingId(product.id);
    setSuccess("");
    setForm({
      name: product.name || "",
      brand: product.brand || "",
      category: product.category || "",
      description: product.description || "",
      price: String(product.price ?? ""),
      discount_price: product.discount_price == null ? "" : String(product.discount_price),
      rating: String(product.rating ?? 0),
      image: product.image || "",
      stock: String(product.stock ?? 0),
      is_active: Boolean(product.is_active),
      is_featured: Boolean(product.is_featured),
      is_trending: Boolean(product.is_trending),
      is_flash_sale: Boolean(product.is_flash_sale),
      flash_sale_start: toDateTimeLocal(product.flash_sale_start),
      flash_sale_end: toDateTimeLocal(product.flash_sale_end),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteProduct = async (productId) => {
    if (!window.confirm("Delete this product? It will disappear from all home-page sections.")) {
      return;
    }
    setError("");
    setSuccess("");
    try {
      await api.delete(`/api/products/${productId}`);
      setProducts((current) => current.filter((product) => product.id !== productId));
      if (editingId === productId) resetForm();
      window.dispatchEvent(new CustomEvent("medikart:products-updated"));
      setSuccess("Product deleted and home-page sections refreshed.");
    } catch (requestError) {
      setError(requestError.response?.data?.detail || "Could not delete product.");
    }
  };

  return (
    <main className="admin-products">
      <header className="admin-products__header">
        <div>
          <h1>Product Management</h1>
          <p>Control product details and choose which home-page section displays each product.</p>
        </div>
        <button type="button" onClick={loadProducts} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </header>

      {error && <p className="admin-products__error" role="alert">{error}</p>}
      {success && <p className="admin-products__success" role="status">{success}</p>}

      <form className="admin-products__form" onSubmit={submitProduct}>
        <h2>{editingId ? "Edit product" : "Add product"}</h2>

        <label>Product name
          <input name="name" value={form.name} onChange={updateField} required maxLength="255" />
        </label>
        <label>Brand
          <input name="brand" value={form.brand} onChange={updateField} maxLength="255" />
        </label>
        <label>Category
          <input name="category" value={form.category} onChange={updateField} required maxLength="100" />
        </label>
        <label>Price (₹)
          <input name="price" type="number" min="0" step="0.01" value={form.price} onChange={updateField} required />
        </label>
        <label>Discount / sale price (₹)
          <input name="discount_price" type="number" min="0" step="0.01" value={form.discount_price} onChange={updateField} />
        </label>
        <label>Rating
          <input name="rating" type="number" min="0" max="5" step="0.1" value={form.rating} onChange={updateField} />
        </label>
        {editingId ? (
          <label>Stock quantity
            <input name="stock" type="number" min="0" step="1" value={form.stock} onChange={updateField} required />
          </label>
        ) : (
          <p className="admin-products__stock-note">
            New products start with 0 stock. Once saved, go to <strong>Vendor &amp; Restock</strong> and use
            "New Product" to tell us which vendor is supplying it and how many units are coming in — stock is
            added automatically as soon as you mark that order "Received".
          </p>
        )}
        <label>Image URL
          <input name="image" type="url" value={form.image} onChange={updateField} placeholder="https://..." />
        </label>
        <label className="admin-products__description">Description
          <textarea name="description" value={form.description} onChange={updateField} rows="3" />
        </label>

        <section className="admin-products__visibility" aria-label="Home page visibility">
          <h3>Home Page Display Settings</h3>
          <p>Turn on a switch to display this product in the corresponding home-page section.</p>
          <div className="admin-products__toggle-grid">
            <ToggleField
              label="Active product"
              description="Product can appear in the shop and home page."
              checked={form.is_active}
              onChange={(event) => updateField({ target: { name: "is_active", type: "checkbox", checked: event.target.checked } })}
            />
            <ToggleField
              label="Featured Products"
              description="Show this product in the Featured Products section."
              checked={form.is_featured}
              onChange={(event) => updateField({ target: { name: "is_featured", type: "checkbox", checked: event.target.checked } })}
            />
            <ToggleField
              label="Trending Products"
              description="Show this product in the Trending Products section."
              checked={form.is_trending}
              onChange={(event) => updateField({ target: { name: "is_trending", type: "checkbox", checked: event.target.checked } })}
            />
            <ToggleField
              label="Flash Sale"
              description="Show while the sale is active and stock is available."
              checked={form.is_flash_sale}
              onChange={(event) => updateField({ target: { name: "is_flash_sale", type: "checkbox", checked: event.target.checked } })}
            />
          </div>
        </section>

        {form.is_flash_sale && (
          <section className="admin-products__flash-dates">
            <h3>Flash Sale Schedule</h3>
            <label>Sale starts
              <input
                type="datetime-local"
                name="flash_sale_start"
                value={form.flash_sale_start}
                onChange={updateField}
                required
              />
            </label>
            <label>Sale ends
              <input
                type="datetime-local"
                name="flash_sale_end"
                value={form.flash_sale_end}
                onChange={updateField}
                min={form.flash_sale_start || undefined}
                required
              />
            </label>
          </section>
        )}

        <div className="admin-products__actions">
          <button type="submit" disabled={saving}>
            {saving ? "Saving..." : editingId ? "Save changes" : "Add product"}
          </button>
          {editingId && <button type="button" onClick={resetForm}>Cancel</button>}
        </div>
      </form>

      <section className="admin-products__table-wrap" aria-label="Product list">
        {loading ? <p role="status">Loading products...</p> : products.length === 0 ? (
          <p>No database products yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Product</th><th>Category</th><th>Price</th><th>Stock</th>
                <th>Featured</th><th>Trending</th><th>Flash Sale</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id}>
                  <td>{product.name}</td>
                  <td>{product.category || "—"}</td>
                  <td>₹{Number(product.discount_price ?? product.price).toLocaleString("en-IN")}</td>
                  <td>{product.stock}</td>
                  <td>{product.is_featured ? "On" : "Off"}</td>
                  <td>{product.is_trending ? "On" : "Off"}</td>
                  <td>{product.is_flash_sale ? "On" : "Off"}</td>
                  <td className="admin-products__row-actions">
                    <button type="button" onClick={() => editProduct(product)}>Edit</button>
                    <button type="button" onClick={() => deleteProduct(product.id)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}

import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../services/api";
import "./ShopByCategory.css";
import medicines from "../../assets/categories/medicines.jpg";
import healthcare from "../../assets/categories/healthcare.png";
import vitamins from "../../assets/categories/vitamins.png";
import personalcare from "../../assets/categories/personalcare.png";
import babycare from "../../assets/categories/babycare.png";
import medicaldevices from "../../assets/categories/medicaldevices.png";
import eyecare from "../../assets/categories/eye-care.png";
import PremiumHealthcare from "../../assets/categories/premium-healthcare.png";
import HairCare from "../../assets/categories/hair-care.png";
import womencare from "../../assets/categories/womencare.png";

const fallbackImages = {
  medicines, healthcare, vitamins, "vitamins & supplements": vitamins,
  "personal care": personalcare, "baby care": babycare,
  "medical devices": medicaldevices, "eye care": eyecare,
  "premium healthcare": PremiumHealthcare, "hair care": HairCare,
  "women's health": womencare,
};
const slugFor = (name = "") => {
  const normalized = name.toLowerCase().trim();
  const known = {
    "vitamins & supplements": "vitamins", "personal care": "personal-care",
    "baby care": "baby-care", "medical devices": "medical-devices",
    "eye care": "eye-care", "premium healthcare": "premium-healthcare",
    "hair care": "hair-care", "women's health": "women-care",
  };
  return known[normalized] || normalized.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
};

function ShopByCategory({ showMoreButton = false }) {
  const [categories, setCategories] = useState([]);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let active = true;
    const loadCategories = async () => {
      try {
        const { data } = await api.get("/api/categories");
        if (active && Array.isArray(data)) {
          setCategories(data.filter((category) => category.is_active !== false));
        }
      } catch (error) {
        // Keep the category area usable when the API is temporarily unavailable.
        if (active) setCategories(Object.entries(fallbackImages).map(([name, image], id) => ({
          id: `fallback-${id}`, name: name.replace(/\b\w/g, (c) => c.toUpperCase()), image,
        })));
      }
    };
    loadCategories();
    const refresh = () => loadCategories();
    window.addEventListener("categoriesUpdated", refresh);
    return () => { active = false; window.removeEventListener("categoriesUpdated", refresh); };
  }, []);

  const displayedCategories = useMemo(
    () => (showAll || !showMoreButton ? categories : categories.slice(0, 4)),
    [categories, showAll, showMoreButton],
  );

  return (
    <section className="shop-category">
      <div className="category-header">
        <h2>Shop by Category</h2>
        <Link to="/categories">View All</Link>
      </div>
      <div className="category-grid">
        {displayedCategories.map((category) => {
          const image = category.image
            ? (/^(https?:|data:)/i.test(category.image)
              ? category.image
              : `${(process.env.REACT_APP_API_URL || "http://127.0.0.1:8000").replace(/\/api\/?$/i, "").replace(/\/$/, "")}/${category.image.replace(/^\//, "")}`)
            : fallbackImages[String(category.name || "").toLowerCase()];
          return <Link to={`/shop/${slugFor(category.name)}`} className="category-card" key={category.id}>
            <div className="category-image">
              {image ? <img src={image} alt={category.name} onError={(event) => {
                const fallback = fallbackImages[String(category.name || "").toLowerCase()];
                if (fallback && event.currentTarget.src !== fallback) event.currentTarget.src = fallback;
                else event.currentTarget.hidden = true;
              }} /> : <span className="category-image-empty" aria-hidden="true">✚</span>}
            </div>
            <h3>{category.name}</h3>
          </Link>;
        })}
      </div>
      {showMoreButton && !showAll && categories.length > 4 && (
        <div className="more-button-container"><button className="more-btn" onClick={() => setShowAll(true)}>More Categories</button></div>
      )}
      {!categories.length && <p className="category-empty">No categories are available right now.</p>}
    </section>
  );
}
export default ShopByCategory;

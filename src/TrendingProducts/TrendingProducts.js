import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import "./TrendingProducts.css";
import { getTrendingProducts } from "../api/productApi";
import { addProductToCart } from "../api/cartApi";
import {
  getProductImage,
  handleProductImageError,
} from "../utils/productImage";

function TrendingProducts() {
  const [addedItems, setAddedItems] = useState({});
  const [trendingProducts, setTrendingProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getTrendingProducts()
      .then((items) => {
        if (active) setTrendingProducts(Array.isArray(items) ? items : []);
      })
      .catch(() => {
        if (active) setError("Trending products could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleAddToCart = async (product) => {
    try {
      await addProductToCart(product);
      toast.success(`${product.name} added to cart!`);
      setAddedItems((previous) => ({ ...previous, [product.id]: true }));
    } catch (error) {
      toast.error(error.message || "Unable to add this product to your cart.");
    }
  };

  return (
    <section className="trending-products">
      <div className="container">
        <div className="trending-header">
          <h2>Trending Products</h2>
          <p>Explore popular products from the MediKart catalog</p>
        </div>
        <div className="trending-grid">
          {loading && <p role="status">Loading trending products...</p>}
          {error && <p role="alert">{error}</p>}
          {!loading && !error && trendingProducts.length === 0 && <p>No trending products available.</p>}
          {trendingProducts.map((product) => (
            <div className="product-card" key={product.id}>
              <img
                src={getProductImage(product.image, product.name, product.category)}
                alt={product.name}
                className="product-image"
                loading="lazy"
                onError={(event) => handleProductImageError(event, product.name, product.category)}
              />
              <div className="product-info">
                <h3>{product.name}</h3>
                <p className="price"><strong>₹{Number(product.discount_price ?? product.price ?? 0).toLocaleString("en-IN")}</strong></p>
                <p className="rating">⭐ {product.rating || "4.5"}</p>
                <div className="button-group">
                  <Link to={`/product/${product.id}`} className="view-btn">View Details</Link>
                  <button
                    className={`cart-btn ${addedItems[product.id] ? "added" : ""}`}
                    onClick={() => handleAddToCart(product)}
                  >
                    {addedItems[product.id] ? "✓ Added" : "Add to Cart"}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default TrendingProducts;

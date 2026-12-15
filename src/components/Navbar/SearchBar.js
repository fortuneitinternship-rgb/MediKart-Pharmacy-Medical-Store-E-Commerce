import React, { useState, useRef, useEffect } from "react";
import { FaSearch, FaTimes } from "react-icons/fa";
import { Link } from "react-router-dom";
import { getProducts } from "../../api/productApi";
import { getApiErrorMessage } from "../../services/api";
import "./SearchBar.css";
import {
  getProductImage,
  handleProductImageError,
} from "../../utils/productImage";

function SearchBar() {
  const [searchTerm, setSearchTerm] = useState("");
  const [showResults, setShowResults] = useState(false);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const searchRef = useRef(null);

  useEffect(() => {
    let active = true;
    const loadProducts = async () => {
      setLoading(true);
      try {
        const items = await getProducts();
        if (active) {
          setProducts(Array.isArray(items) ? items : []);
          setLoadError("");
        }
      } catch (error) {
        if (active) setLoadError(getApiErrorMessage(error, "Products could not be loaded."));
      } finally {
        if (active) setLoading(false);
      }
    };
    const refresh = () => loadProducts();
    loadProducts();
    window.addEventListener("medikart:products-updated", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      window.removeEventListener("medikart:products-updated", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        searchRef.current &&
        !searchRef.current.contains(e.target)
      ) {
        setShowResults(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () =>
      document.removeEventListener(
        "mousedown",
        handleClickOutside
      );
  }, []);

  const normalizedSearch = searchTerm.trim().toLowerCase();
  const filteredProducts = products.filter((product) =>
    `${product.name || ""} ${product.brand || ""} ${product.category || ""} ${product.description || ""}`
      .toLowerCase()
      .includes(normalizedSearch)
  );

  const handleClear = () => {
    setSearchTerm("");
    setShowResults(false);
  };

  return (
    <div className="search-wrapper" ref={searchRef}>
      <div className="search-container">
        {/* Left Search Icon */}
        <FaSearch className="search-left-icon" />

        <input
          type="text"
          placeholder="Search Medicines..."
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setShowResults(true);
          }}
          onFocus={() => {
            setShowResults(Boolean(searchTerm));
            // Fetch current catalogue when the customer opens the search field.
            getProducts().then((items) => setProducts(Array.isArray(items) ? items : [])).catch(() => {});
          }}
          className="search-input"
        />

        {/* Right Close Icon */}
        {searchTerm && (
          <FaTimes
            className="search-close-icon"
            onClick={handleClear}
          />
        )}
      </div>

      {showResults && searchTerm && (
        <div className="search-results">
          {loading ? (
            <div className="no-results" role="status">Loading products...</div>
          ) : loadError ? (
            <div className="no-results" role="alert">{loadError}</div>
          ) : filteredProducts.length > 0 ? (
            filteredProducts.map((product) => (
              <Link
                key={product.id}
                to={`/product/${product.id}`}
                className="search-item"
                onClick={() => setShowResults(false)}
              >
                <img
                  src={getProductImage(
                    product.image,
                    product.name,
                    product.category
                  )}
                  alt={product.name}
                  onError={(event) =>
                    handleProductImageError(
                      event,
                      product.name,
                      product.category
                    )
                  }
                />

                <div>
                  <h4>{product.name}</h4>
                  <p>₹{product.discount_price ?? product.price}</p>
                </div>
              </Link>
            ))
          ) : (
            <div className="no-results">
              No products found
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default SearchBar;
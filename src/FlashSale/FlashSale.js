import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import styles from "./FlashSale.module.css";
import { getFlashSaleProducts } from "../api/productApi";
import { addProductToCart } from "../api/cartApi";
import useProductSection from "../hooks/useProductSection";
import {
  getProductImage,
  handleProductImageError,
} from "../utils/productImage";

const FlashSale = () => {
  const [timeLeft, setTimeLeft] = useState({
    hours: "24",
    minutes: "00",
    seconds: "00",
  });
  const [addedItems, setAddedItems] = useState({});
  const [loadingItems, setLoadingItems] = useState({});

  const {
    products: flashSaleProducts,
    loading,
    error,
  } = useProductSection(getFlashSaleProducts, "Flash-sale");

  useEffect(() => {
    const target = Date.now() + 24 * 60 * 60 * 1000;
    const updateTimer = () => {
      const difference = Math.max(0, target - Date.now());
      setTimeLeft({
        hours: String(Math.floor(difference / 3600000)).padStart(2, "0"),
        minutes: String(Math.floor((difference / 60000) % 60)).padStart(2, "0"),
        seconds: String(Math.floor((difference / 1000) % 60)).padStart(2, "0"),
      });
      return difference > 0;
    };

    updateTimer();
    const timer = window.setInterval(() => {
      if (!updateTimer()) window.clearInterval(timer);
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  const handleAddToCart = async (product) => {
    if (!product?.id || loadingItems[product.id]) return;

    setLoadingItems((previous) => ({ ...previous, [product.id]: true }));
    try {
      await addProductToCart(product);
      toast.success(`${product.name} added to cart!`);
      setAddedItems((previous) => ({ ...previous, [product.id]: true }));
      window.setTimeout(() => {
        setAddedItems((previous) => ({ ...previous, [product.id]: false }));
      }, 2000);
    } catch (cartError) {
      toast.error(cartError?.message || "Unable to add this product to your cart.");
    } finally {
      setLoadingItems((previous) => ({ ...previous, [product.id]: false }));
    }
  };

  return (
    <section className={styles.flashSale}>
      <div>
        <div className={styles.header}>
          <div className={styles.titleSection}>
            <h2>Flash Sale</h2>
            <p>Limited-time offers selected by MediKart</p>
          </div>
          <div className={styles.timer} aria-label="Flash sale countdown">
            <div className={styles.timeBox}><span>{timeLeft.hours}</span><small>Hours</small></div>
            <div className={styles.timeBox}><span>{timeLeft.minutes}</span><small>Minutes</small></div>
            <div className={styles.timeBox}><span>{timeLeft.seconds}</span><small>Seconds</small></div>
          </div>
        </div>

        {loading && <p role="status">Loading flash-sale products...</p>}
        {error && <p role="alert">{error}</p>}
        {!loading && !error && flashSaleProducts.length === 0 && (
          <p>No active flash-sale products available.</p>
        )}

        <div className={styles.productGrid}>
          {flashSaleProducts.map((product) => (
            <article className={styles.productCard} key={product.id}>
              <div className={styles.imageWrapper}>
                <img
                  className={styles.productImage}
                  src={getProductImage(product.image, product.name, product.category)}
                  alt={product.name}
                  loading="lazy"
                  onError={(event) =>
                    handleProductImageError(event, product.name, product.category)
                  }
                />
              </div>
              <div className={styles.cardContent}>
                <h3>{product.name}</h3>
                <div className={styles.priceSection}>
                  {product.discount_price != null && (
                    <span className={styles.originalPrice}>₹{Number(product.price).toLocaleString("en-IN")}</span>
                  )}
                  <span className={styles.discountedPrice}>
                    ₹{Number(product.discount_price ?? product.price ?? 0).toLocaleString("en-IN")}
                  </span>
                </div>
                {product.discount_percentage > 0 && (
                  <p>{Math.round(product.discount_percentage)}% OFF</p>
                )}
                <p>⭐ {product.rating || "4.5"}</p>
                <div className={styles.buttonGroup}>
                  <Link className={styles.viewBtn} to={`/product/${product.id}`}>View Details</Link>
                  <button
                    type="button"
                    className={`${styles.cartBtn} ${addedItems[product.id] ? styles.added : ""}`}
                    onClick={() => handleAddToCart(product)}
                    disabled={Boolean(loadingItems[product.id])}
                  >
                    {loadingItems[product.id]
                      ? "Adding..."
                      : addedItems[product.id]
                        ? "✓ Added"
                        : "Add to Cart"}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FlashSale;

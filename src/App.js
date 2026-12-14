import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Navigate,
  Routes,
  Route,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import "./mobile-responsive.css";
import { isAuthenticated } from "./api/loginApi";
import AdminLogin from "./pages/AdminLogin";
import AdminPanel from "./pages/AdminPanel";
import DeliveryLogin from "./pages/DeliveryLogin";
import DeliveryPortal from "./pages/DeliveryPortal";
import DeliveryRegistration from "./pages/DeliveryRegistration";

// Layout
import Navbar from "./components/Navbar/Navbar";
import Footer from "./components/Footer/Footer";
import ScrollToTop from "./ScrollToTop/ScrollToTop";

// Main Pages
import Home from "./pages/Home/Home";
import Shop from "./pages/Shop/Shop";
import About from "./pages/About/About";
import Categories from "./pages/Categories/Categories";
import Contact from "./pages/Contact/Contact";

// Authentication
import Login from "./components/Login/Login";
import Register from "./components/Register/Register";
import ForgotPassword from "./components/ForgotPassword/ForgotPassword";
import Feedback from "./components/Feedback/Feedback";

// Products
import ProductListingPage from "./pages/ProductListingPage";
import ProductListing from "./pages/ProductListing/ProductListing";
import ProductDetails from "./pages/ProductDetails/ProductDetails";
import QuantitySelector from "./components/QuantitySelector/QuantitySelector";
import RelatedProducts from "./components/RelatedProducts/RelatedProducts";
import ProductSpecifications from "./components/ProductSpecifications/ProductSpecifications";

// Shopping
import Wishlist from "./pages/Wishlist/Wishlist";
import Cart from "./pages/Cart/Cart";
import Checkout from "./pages/Checkout/Checkout";

// Orders
import OrderConfirmation from "./pages/OrderConfirmation/OrderConfirmation";
import OrderDetails from "./pages/Orders/OrderDetails";
import OrderHistory from "./pages/OrderHistory/OrderHistory";
import Orders from "./pages/Orders/Orders";
import TrackOrder from "./pages/TrackOrder/TrackOrder";

// Account
import Account from "./pages/Account/Account";
import Profile from "./pages/Profile/Profile";
import Payments from "./pages/Payments/Payments";
import Addresses from "./pages/Addresses/Addresses";
import UploadPrescription from "./pages/UploadPrescription/UploadPrescription";
import HealthRecords from "./pages/HealthRecords/HealthRecords";
import Offers from "./pages/Offers/Offers";
import Notifications from "./pages/Notifications/Notifications";
import Settings from "./pages/Settings/Settings";
import Help from "./pages/Helps/Help";

// Information
import PrivacyPolicy from "./pages/PrivacyPolicy/PrivacyPolicy";
import TermsConditions from "./pages/TermsConditions/TermsConditions";
import ShippingPolicy from "./pages/ShippingPolicy/ShippingPolicy";
import Careers from "./pages/Careers/Careers";
import Blog from "./pages/Blog/Blog";
import FAQ from "./pages/FAQ/FAQ";

// Extra Pages
import Reviews from "./pages/Reviews/Reviews";
import CompareProducts from "./pages/CompareProducts/CompareProducts";
import Gallery from "./pages/Gallery/Gallery";

// Error Pages
import Error404 from "./pages/Error404/Error404";
import Error500 from "./pages/Error500/Error500";
import NoInternet from "./pages/NoInternet/NoInternet";
import AccessDenied from "./pages/AccessDenied/AccessDenied";
import Maintenance from "./pages/Maintenance/Maintenance";
import EmptyState from "./pages/EmptyState/EmptyState";

function Layout() {
  const location = useLocation();
  const navigate = useNavigate();

  const protectedRoutes = [
    "/checkout",
    "/order-confirmation",
    "/order-history",
    "/orders",
    "/track-order",
    "/account",
    "/profile",
    "/payments",
    "/addresses",
    "/upload-prescription",
    "/health-records",
    "/offers",
    "/notifications",
    "/settings",
  ];
  const isPublicRoute =
    location.pathname === "/login" ||
    location.pathname === "/register" ||
    location.pathname === "/forgot-password";
  const requiresAuthentication = protectedRoutes.some(
    (route) =>
      location.pathname === route ||
      location.pathname.startsWith(`${route}/`)
  );
  const isAdminRoute = location.pathname === "/admin" || location.pathname.startsWith("/admin/");
  const requiresAdminLogin = isAdminRoute && location.pathname !== "/admin/login";
  const isDeliveryRoute = location.pathname === "/delivery" ||
    location.pathname.startsWith("/delivery/");
  const hideNavbar = isPublicRoute || isAdminRoute || isDeliveryRoute;

  if (requiresAdminLogin && !isAuthenticated()) {
    return <Navigate to="/admin/login" replace />;
  }

  if (!isAuthenticated() && requiresAuthentication) {
    return (
      <Navigate
        to="/login"
        state={{ from: location }}
        replace
      />
    );
  }

  return (
    <>
      <ScrollToTop />

      {!hideNavbar && <Navbar />}

      <Routes>
        {/* MediKart owner administration */}
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminPanel />} />
        <Route path="/delivery/login" element={<DeliveryLogin />} />
        <Route path="/delivery/register" element={<DeliveryRegistration />} />
        <Route path="/delivery" element={<DeliveryPortal />} />

        {/* Home */}
        <Route
          path="/"
          element={<Home />}
        />

        {/* Authentication */}
        <Route
          path="/login"
          element={
            <Login
              onLoginSuccess={() =>
                navigate(location.state?.from || "/", {
                  replace: true,
                })
              }
            />
          }
        />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/feedback" element={<Feedback />} />

        {/* Main Pages */}
        <Route path="/about" element={<About />} />
        <Route path="/categories" element={<Categories />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/help" element={<Help />} />

        {/* Shop */}
        <Route path="/shop" element={<Shop />} />
        <Route path="/shop/:category" element={<Shop />} />

        {/* Product Listing */}
        <Route path="/products" element={<ProductListingPage />} />
        <Route path="/product-listing" element={<ProductListing />} />

        {/* Product Details */}
        <Route path="/product/:id" element={<ProductDetails />} />

        {/* Cart */}
        <Route path="/cart" element={<Cart />} />

        {/* Wishlist */}
        <Route path="/wishlist" element={<Wishlist />} />

        {/* Checkout */}
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/checkout/:id" element={<Checkout />} />

        {/* Order Confirmation */}
        <Route
          path="/order-confirmation"
          element={<OrderConfirmation />}
        />

        {/* Orders */}
        <Route path="/order-history" element={<OrderHistory />} />
        <Route path="/orders" element={<Orders />} />
        <Route path="/orders/:id" element={<OrderDetails />} />

        {/* Track Order */}
        <Route path="/track-order" element={<TrackOrder />} />
        <Route
          path="/track-order/:orderId"
          element={<TrackOrder />}
        />

        {/* Demo Components */}
        <Route
          path="/quantity-selector"
          element={
            <QuantitySelector
              quantity={1}
              setQuantity={() => { }}
            />
          }
        />

        <Route
          path="/related-products"
          element={<RelatedProducts />}
        />

        <Route
          path="/product-specifications"
          element={<ProductSpecifications product={[0]} />}
        />

        {/* Policies */}
        <Route
          path="/privacy-policy"
          element={<PrivacyPolicy />}
        />

        <Route
          path="/terms-conditions"
          element={<TermsConditions />}
        />

        <Route
          path="/shipping-policy"
          element={<ShippingPolicy />}
        />

        {/* Information */}
        <Route path="/careers" element={<Careers />} />
        <Route path="/blog" element={<Blog />} />
        <Route path="/faq" element={<FAQ />} />
        <Route path="/reviews" element={<Reviews />} />
        <Route
          path="/compare-products"
          element={<CompareProducts />}
        />
        <Route path="/gallery" element={<Gallery />} />

        {/* Account */}
        <Route path="/account" element={<Account />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/payments" element={<Payments />} />
        <Route path="/addresses" element={<Addresses />} />
        <Route path="/upload-prescription" element={<UploadPrescription />} />
        <Route path="/health-records" element={<HealthRecords />} />
        <Route path="/offers" element={<Offers />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/settings" element={<Settings />} />

        {/* Error / Status */}
        <Route path="/500" element={<Error500 />} />
        <Route path="/no-internet" element={<NoInternet />} />
        <Route path="/access-denied" element={<AccessDenied />} />
        <Route path="/maintenance" element={<Maintenance />} />
        <Route path="/empty" element={<EmptyState />} />

        {/* 404 */}
        <Route path="*" element={<Error404 />} />
      </Routes>

      {!hideNavbar && <Footer />}

      <ToastContainer
        position="top-right"
        autoClose={2000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="colored"
      />
    </>
  );
}


const USER_AWAY_TIMESTAMP_KEY = "medikart_user_away_at";
const LAST_ACTIVITY_KEY = "medikart_last_activity_at";
const SESSION_EXPIRED_FLAG = "medikart_session_expired";
// Both shoppers and admins are signed out after this many ms of inactivity.
const IDLE_LIMIT_MS = 5 * 60 * 1000;
const IDLE_CHECK_INTERVAL_MS = 10 * 1000;
// Don't write to localStorage on every single mousemove/scroll — only once
// every few seconds is enough to keep the "last activity" timestamp fresh.
const ACTIVITY_WRITE_THROTTLE_MS = 5 * 1000;

/*
 * Signs a user OR admin out automatically after 5 minutes with no activity
 * (no mouse movement, clicks, key presses, scrolling or touches), and after
 * returning to a tab that was away for 5+ minutes. On sign-out it drops a
 * "please log in again" flag that the Login / Admin Login pages read once
 * and then clear.
 */
function InactivityLogout() {
  const navigate = useNavigate();
  useEffect(() => {
    const getSessionUser = () => {
      try { return JSON.parse(localStorage.getItem("user") || "null"); }
      catch { return null; }
    };
    const hasSession = () => Boolean(
      localStorage.getItem("access_token") ||
      localStorage.getItem("accessToken") ||
      localStorage.getItem("token")
    );
    const isAdminSession = () => getSessionUser()?.is_admin === true;

    const clearSession = () => {
      const wasAdmin = isAdminSession();
      ["access_token", "accessToken", "token", "username", "isLoggedIn", "user", USER_AWAY_TIMESTAMP_KEY, LAST_ACTIVITY_KEY]
        .forEach((key) => localStorage.removeItem(key));
      sessionStorage.setItem(SESSION_EXPIRED_FLAG, "1");
      window.dispatchEvent(new Event("userUpdated"));
      navigate(wasAdmin ? "/admin/login" : "/login", { replace: true });
    };

    const checkAwayTime = () => {
      if (!hasSession()) {
        localStorage.removeItem(USER_AWAY_TIMESTAMP_KEY);
        return;
      }
      const awayAt = Number(localStorage.getItem(USER_AWAY_TIMESTAMP_KEY) || 0);
      if (awayAt && Date.now() - awayAt >= IDLE_LIMIT_MS) {
        clearSession();
      } else {
        localStorage.removeItem(USER_AWAY_TIMESTAMP_KEY);
      }
    };
    const markAway = () => {
      if (hasSession()) {
        localStorage.setItem(USER_AWAY_TIMESTAMP_KEY, String(Date.now()));
      }
    };

    // True in-page idle check: fires even if the tab stays focused the
    // whole time but the person simply stops interacting with it.
    const checkIdleTime = () => {
      if (!hasSession()) return;
      const lastActivity = Number(localStorage.getItem(LAST_ACTIVITY_KEY) || Date.now());
      if (Date.now() - lastActivity >= IDLE_LIMIT_MS) {
        clearSession();
      }
    };

    let lastWrite = 0;
    const recordActivity = () => {
      const now = Date.now();
      if (now - lastWrite < ACTIVITY_WRITE_THROTTLE_MS) return;
      lastWrite = now;
      if (hasSession()) localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
    };

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") markAway();
      else { checkAwayTime(); recordActivity(); }
    };

    const activityEvents = ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "click"];
    activityEvents.forEach((eventName) => window.addEventListener(eventName, recordActivity, { passive: true }));
    window.addEventListener("pagehide", markAway);
    window.addEventListener("pageshow", checkAwayTime);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("userUpdated", checkAwayTime);
    const idleTimer = window.setInterval(checkIdleTime, IDLE_CHECK_INTERVAL_MS);

    checkAwayTime();
    recordActivity();

    return () => {
      activityEvents.forEach((eventName) => window.removeEventListener(eventName, recordActivity));
      window.removeEventListener("pagehide", markAway);
      window.removeEventListener("pageshow", checkAwayTime);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("userUpdated", checkAwayTime);
      window.clearInterval(idleTimer);
    };
  }, [navigate]);
  return null;
}

function WelcomeMessage() {
  const [message, setMessage] = useState("");
  useEffect(() => {
    const show = (event) => {
      setMessage(event.detail?.message || "Welcome to MediKart!");
      window.setTimeout(() => setMessage(""), 2600);
    };
    window.addEventListener("medikart:welcome", show);
    return () => window.removeEventListener("medikart:welcome", show);
  }, []);
  if (!message) return null;
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 100000, display: "grid", placeItems: "center", background: "rgba(15, 23, 42, .28)", padding: 20 }} role="status" aria-live="polite">
      <div style={{ width: "min(440px, 100%)", padding: "28px 32px", borderRadius: 16, background: "#fff", boxShadow: "0 18px 60px rgba(0,0,0,.22)", textAlign: "center" }}>
        <div style={{ fontSize: 34, marginBottom: 10 }}>✓</div>
        <h2 style={{ margin: "0 0 8px", color: "#173b2b" }}>Welcome!</h2>
        <p style={{ margin: 0, color: "#475569" }}>{message}</p>
      </div>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <InactivityLogout />
      <WelcomeMessage />
      <Layout />
    </BrowserRouter>
  );
}

export default App;
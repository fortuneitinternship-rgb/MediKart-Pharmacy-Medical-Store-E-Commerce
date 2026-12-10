import { useEffect } from "react";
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


function InactivityLogout() {
  const navigate = useNavigate();
  useEffect(() => {
    let timer;
    const loggedIn = () => Boolean(
      localStorage.getItem("access_token") ||
      localStorage.getItem("accessToken") ||
      localStorage.getItem("token") ||
      localStorage.getItem("user")
    );
    const reset = () => {
      window.clearTimeout(timer);
      if (!loggedIn()) return;
      timer = window.setTimeout(() => {
        const adminSession = window.location.pathname.startsWith("/admin");
        ["access_token", "accessToken", "token", "username", "isLoggedIn", "user"].forEach((key) => localStorage.removeItem(key));
        window.dispatchEvent(new Event("userUpdated"));
        window.alert("Your session expired due to 5 minutes of inactivity. Please log in again.");
        navigate(adminSession ? "/admin/login" : "/login", { replace: true });
      }, 5 * 60 * 1000);
    };
    const events = ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "click"];
    events.forEach((eventName) => window.addEventListener(eventName, reset, { passive: true }));
    window.addEventListener("userUpdated", reset);
    window.addEventListener("storage", reset);
    reset();
    return () => {
      window.clearTimeout(timer);
      events.forEach((eventName) => window.removeEventListener(eventName, reset));
      window.removeEventListener("userUpdated", reset);
      window.removeEventListener("storage", reset);
    };
  }, [navigate]);
  return null;
}

function App() {
  return (
    <BrowserRouter>
      <InactivityLogout />
      <Layout />
    </BrowserRouter>
  );
}

export default App;
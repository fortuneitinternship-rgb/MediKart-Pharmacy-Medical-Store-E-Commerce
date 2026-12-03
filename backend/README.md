# MediKart Backend

## Run the API

From the repository root in PowerShell:

```powershell
cd .\medikart
npm install
npm run export:catalog
cd .\backend
if (!(Test-Path .env)) { Copy-Item .env.example .env }
# Use SQLite without a local MySQL server by setting DATABASE_URL in .env:
# DATABASE_URL=sqlite:///./medikart.db
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m app.scripts.seed_product_catalog
uvicorn app.main:app --reload
```

`backend\.env` is loaded from the backend folder regardless of the current working directory. If `DATABASE_URL` is omitted, the API uses SQLite at `backend\medikart.db`; the database file is created automatically and keeps records across restarts. Relative SQLite URLs such as `sqlite:///./medikart.db` resolve from the backend folder, not the terminal's current directory. Existing `.env` settings override this default. To use MySQL instead, keep the MySQL URL from `.env.example`, create the `medikart` database, and grant the configured user permission to create and alter tables. Startup upgrades legacy address columns (`name`/`address_line`) without dropping saved address data, creates missing tables, and applies idempotent versioned upgrades for payment, tax, inventory-reservation, and review-owner columns. New schema changes still require a reviewed upgrade before release; `Base.metadata.create_all()` does not migrate arbitrary changes to existing tables.

The local MySQL connection in `.env.example` is:

```dotenv
DATABASE_URL=mysql+pymysql://medikart_user:root@localhost:3306/medikart
```

Copy `.env.example` to `.env` before starting the API. The example is configured for MySQL; replace its `DATABASE_URL` with `sqlite:///./medikart.db` to use SQLite instead. `.env` is ignored by Git; do not commit real database credentials. All backend API reads and writes share this `DATABASE_URL`, including users, products, cart, wishlist, addresses, orders, payments, and submissions.

Open interactive API docs at http://127.0.0.1:8000/docs. CORS reads comma-separated `FRONTEND_ORIGINS` and allows all methods/headers, including browser `OPTIONS` preflights. The defaults include Create React App ports 3000 and 3001, plus Vite port 5173, on both `localhost` and `127.0.0.1`.

## Ratings, notifications, sales, and prescriptions

Product ratings are attached to product IDs and are visible on product details and in the admin review list. Administrators can send a notification to one active customer or broadcast to all active customers; customers see and manage these messages on their Notifications page. Admin product sales analysis uses actual non-cancelled order-item quantities for rolling 7-, 30-, and 90-day totals, lifetime sold units, and the most recent purchase date. Sales pace is classified from total stock minus current stock (lifetime units sold), using configurable defaults: fast at 100+ units, moderate at 30–99, slow at 5–29, and rarely selling at 0–4. Threshold changes are stored in the administrator's browser.

Prescription OCR runs locally on the API server; prescription files and extracted text are not sent to an external OCR service. The Docker image installs Tesseract automatically. For a non-Docker setup, install the Tesseract executable in addition to `requirements.txt`. OCR text is only a reading aid: an authorized pharmacist must inspect the original prescription, verify each selected catalog product, and explicitly confirm before recommendations are sent to the customer's Notifications page. Recommendations do not create an order or dispense medicine.

## Frontend

From a second PowerShell terminal:

```powershell
cd .\medikart
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm install
npm start
```

`REACT_APP_API_URL` defaults to `http://127.0.0.1:8000`. Change it in `medikart\.env` if the API runs elsewhere, then restart Create React App. Protected requests use the stored access token as `Authorization: Bearer <token>`.

The storefront, product listings, and product details are available before login. Sign in is required for account pages and checkout; guests can browse products and are prompted to sign in to access a saved cart or place an order. Checkout loads the cart from the API, saves the delivery address, creates the order through the API, and displays the returned order ID. The address step supports manual entry or browser geolocation with an OpenStreetMap preview; location access is requested only when the shopper chooses “Choose on Map.”

Product creation and updates reject duplicate names (case-insensitive, whitespace-normalized) and duplicate image URLs. Product image uploads also reject identical image-file contents. The catalog export skips repeated product names, but retains distinct products that share an image. Category-local storefront IDs may differ from database IDs; authenticated cart adds and guest-cart imports resolve products against the live API catalog by name and category.

## API connection map

Frontend paths below are relative to `medikart\src`.

| Method and endpoint | Frontend caller |
|---|---|
| `POST /api/auth/register` | `components/Register/Register.js` via `api/loginApi.js` |
| `POST /api/auth/login`, `GET /api/auth/me` | `components/Login/Login.js` via `api/loginApi.js` |
| `POST /api/auth/forgot-password`, `/api/auth/resend-otp`, `/api/auth/verify-otp`, `/api/auth/reset-password` | `components/ForgotPassword/ForgotPassword.js` via `api/loginApi.js` |
| `POST /api/auth/send-otp` | No current frontend caller |
| `GET/PUT /api/users/me` | `pages/Profile/Profile.js` via `api/loginApi.js` |
| `GET/POST /api/addresses`, `PUT/DELETE /api/addresses/{id}` | `pages/Addresses/Addresses.js` via `api/addressApi.js` |
| `GET /api/checkout/cart`, `POST /api/checkout/address`, `POST /api/checkout/orders` | `pages/Checkout/Checkout.js` via `api/checkoutApi.js`; cart checkout clears ordered cart rows, while Buy Now checks out the selected product without changing the saved cart |
| `GET /api/checkout/config` | Checkout tax-rate and shipping configuration; the server recalculates totals and validates inventory |
| `GET /api/payments/config`, `POST /api/payments/razorpay/order`, `POST /api/payments/razorpay/verify` | Checkout opens Razorpay Checkout and verifies captured payments server-side; `/api/payments/razorpay/webhook` handles provider events |
| `GET/POST /api/orders/`, `GET /api/orders/{order_id}`, `PATCH /api/orders/{order_id}/cancel`, `GET /api/orders/{order_id}/track` | `api/ordersApi.js`; tracking responses include booking, payment completion, latest delivery-status update, delivery, and cancellation timestamps; the page refreshes status every 30 seconds |
| `GET/POST /api/cart`, `POST /api/cart/import`, `PUT/DELETE /api/cart/{id}` | `api/cartApi.js`; anonymous cart contents migrate idempotently after login |
| `GET/POST /api/wishlist`, `POST /api/wishlist/import`, `DELETE /api/wishlist/{product_id}` | `api/wishlistApi.js`; anonymous wishlist contents migrate idempotently after login |
| `GET/POST/DELETE /api/compare[/{product_id}]` | `api/compare.py`; signed-in users can compare up to four products |
| `GET /api/products` (optional `q`, `category`, `min_price`, `max_price`, `sort_by`, `sort_order`, `limit`, `offset`), `GET /api/products/{id}` | `pages/ProductListingPage.js`, `pages/ProductDetails/ProductDetails.js` |
| `GET /api/products/categories`, admin `POST/PUT/DELETE /api/products/categories[/{id}]` | Product category listing and administration |
| `POST/PUT/DELETE /api/products[/{id}]` (admin bearer token required) | `pages/AdminProducts/AdminProducts.js` via `services/api.js` |
| `GET /api/products/featured`, `/trending`, `/flash-sale`, `/new-arrivals` | Available in `api/productApi.js`; the home sections still use static presentation data |
| `POST /api/newsletter/subscribe` | `components/Newsletter/Newsletter.js` via `services/api.js`; displays backend success/error responses |
| Card endpoints | `pages/Payments/Payments.js` expects card endpoints, but no `/api/cards` router is currently registered |
| `GET/POST /api/coupons`, `POST /api/coupons/validate`, admin `GET/PUT/DELETE /api/coupons/{id}` | Coupon validation is also enforced during checkout; coupon use is counted with order creation |
| `POST /api/uploads/products/{product_id}` | Admin-only JPEG/PNG/WebP upload; files are served under `/uploads` |
| `GET/POST /api/returns`, admin `GET/PATCH /api/returns/admin[/{id}]` | Signed-in shoppers can request returns for delivered orders; administrators manage the request/refund status |
| `GET /api/admin/orders`, `PATCH /api/admin/orders/{order_id}/status` | Admin order listing, filtering, and guarded status transitions |
| `GET /api/admin/product-sales?window_days=30` | Admin product sales totals for 7/30/90 days and lifetime, stock, last purchase, and lifetime-based classification |
| `POST /api/admin/notifications` | Admin sends a persistent notification to one customer or all active customers |
| `GET /api/admin/reports/sales`, `GET /api/admin/dashboard` | Admin sales summaries and dashboard metrics |
| `POST /api/contact/messages`, admin `GET /api/admin/contact/messages` | `pages/Contact/Contact.js` |
| `GET/POST /api/reviews[?product_id=...]` | `pages/Reviews/Reviews.js` and product-detail ratings |
| `POST /api/feedback` | `components/Feedback/Feedback.js` |
| `GET/POST/DELETE /api/health-records` | `pages/HealthRecords/HealthRecords.js` |
| `GET/POST /api/prescriptions`, `GET/PATCH/DELETE /api/notifications` | Customer prescription uploads and persistent notifications |
| `GET /api/admin/prescriptions`, admin file access and `POST .../{id}/recommendations` | Admin pharmacist review of local OCR output and product recommendations |

The shared `services/api.js` client uses `REACT_APP_API_URL` (default `http://127.0.0.1:8000`) and attaches the signed-in user's bearer token. Cart and wishlist imports use persistent migration IDs so retries do not duplicate items. Product image uploads are stored under `UPLOAD_DIR` (default `backend\uploads`) and served from `/uploads`. Checkout validates coupons on the server and records their usage with the order.

Local development defaults to `PAYMENT_MODE=simulator`; simulated receipts never represent a real charge. For live Razorpay checkout, set `PAYMENT_MODE=razorpay`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`. The backend creates provider orders, validates checkout signatures, fetches the provider payment to confirm capture, and verifies signed, idempotent `payment.captured`/`payment.failed` webhooks at `POST /api/payments/razorpay/webhook`. Configure that exact webhook URL in the Razorpay dashboard and keep the key secret/webhook secret only in the backend environment. Never store full card numbers or CVV values in this application. Test using Razorpay test credentials before changing to live keys.

The checkout configuration endpoint returns the server's GST rate and shipping thresholds; the order API recalculates both and decrements product inventory in the same database transaction. `GST_RATE_PERCENT` defaults to zero because rates depend on product classification and applicable tax rules. Set rates only after confirming your tax treatment; this single-rate setting is not a substitute for item-level GST accounting.

## Refresh the Shop catalog

The source catalog contains 217 products in 10 categories. Repeat these commands after changing the frontend catalog, using the same database configured by `DATABASE_URL`:

```powershell
cd .\medikart
npm run export:catalog
cd .\backend
.\environment\Scripts\python.exe -m app.scripts.seed_product_catalog
```

The export is written to `backend\data\product_catalog.json`. Each catalog item carries the frontend product `id`, and that id becomes the database primary key, so the product IDs the React app sends to the cart, wishlist and checkout are the rows stored in MySQL. Run the seed with `--prune` once after this change to delete old products that are not in the catalog (their cart and wishlist rows are removed with them). The sync creates missing categories and products, fills only missing catalog details on existing products, and replaces missing, promotional-banner, or generic `productN.*` image placeholders with the matching catalog image path. Existing product pricing and other non-empty product details are preserved. The sync also adds the catalog detail columns to an existing `products` table and removes a legacy name-only unique index so the same product name can exist in distinct categories. Run it again after changing the frontend catalog; it is safe to repeat. The Shop then loads all active products and categories from `GET /api/products`; “Load More Products” reveals the next batch and “Show All Products” reveals the full filtered catalog.

After registering, make an administrator in the configured database before using Product Inventory:

```sql
UPDATE users SET is_admin = 1 WHERE email = 'your@email.com';
```

## OTP email configuration and diagnostics

Forgot-password first creates a pending approval in the Admin Panel under **Password reset requests**. An administrator may approve or reject it. Approval sends a one-time code directly to the customer's email; the customer verifies the code and chooses a new password. Admins never see the OTP or the new password. SMTP sender credentials are required when the admin approves a request; the error `Email delivery is not configured` means these credentials are missing.

1. Open your Google Account security settings: https://myaccount.google.com/security
2. Enable 2-Step Verification, then create an App Password: https://myaccount.google.com/apppasswords
3. Copy `backend\.env.example` to `backend\.env` if needed, and set these values in `backend\.env`:

   ```dotenv
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_EMAIL=your-sender@gmail.com
   SMTP_PASSWORD=your-16-character-google-app-password
   ```

   Use the generated App Password, not your usual Google password. Keep the `.env` file private and never commit or share its contents.
4. Restart the backend API. From the `backend` directory, test delivery with `python test_email.py your-recipient@example.com`.
5. Request a new reset code from MediKart. Codes issued before email delivery was configured will not have reached your inbox.

Port 587 uses SMTP plus STARTTLS; port 465 selects SMTP_SSL. OTP values are stored as an HMAC hash, expire after `OTP_EXPIRE_MINUTES` (default 5), allow `OTP_MAX_ATTEMPTS` failures (default 3), and can be re-requested after `OTP_RESEND_COOLDOWN_SECONDS` (default 60). Email delivery is synchronous, so SMTP errors return HTTP 503 rather than a success response.

Test SMTP independently from the backend directory:

```powershell
.\environment\Scripts\Activate.ps1
python test_email.py recipient@example.com
```

Omit the recipient argument to be prompted. The test message contains a clearly marked test OTP. Check whether a firewall/antivirus/network blocks the Gmail ports in PowerShell:

```powershell
Test-NetConnection smtp.gmail.com -Port 587
Test-NetConnection smtp.gmail.com -Port 465
```

`TcpTestSucceeded: False` means the TCP connection is blocked or unreachable. Allow outbound TCP for the selected port in Windows Defender Firewall/antivirus or ask the network administrator; do not disable protection globally.

## Verify records directly

The root and `/health` endpoints only report API status; they do not create
records. Create records through the corresponding `POST` endpoints in `/docs`
or through the frontend, then inspect the database configured by
`DATABASE_URL`. Successful user, address, cart, order, and submission writes
are committed before the API responds.

For the configured MySQL database, connect to `medikart` in MySQL Workbench (or another MySQL client) using the same host/database from `DATABASE_URL`, then run:

```sql
SELECT id, name, email, phone, last_login FROM users;
SELECT id, name, price, stock, category_id FROM products;
SELECT id, user_id, full_name, address_line1, city, state, pincode FROM addresses;
SELECT id, user_id, product_id, quantity FROM cart_items;
SELECT id, order_id, user_id, product_amount, total_amount, status FROM orders;
SELECT id, order_id, product_id, quantity FROM order_items;
SELECT email, expires_at, attempts, is_used FROM email_otps;
```

For SQLite, open the exact file from the `sqlite:///...` URL in DB Browser for SQLite and run the same SQL. Never query or display `hashed_password` or `otp_hash` as if they were plaintext.

## Python version recommendation

Python 3.14.2 runs the current backend tests, but Python 3.12 is the safer project runtime while Python database/security dependencies complete 3.14 support. Keep the current environment until the new one is verified. Install Python 3.12 first, then recreate the venv from the repository root:

```powershell
cd .\medikart\backend
deactivate
if (Test-Path .\environment) { Rename-Item .\environment .\environment-py314-backup }
py -3.12 -m venv environment
.\environment\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python -m pytest -v
```

`py -3.12` requires the Python 3.12 Windows runtime to be installed and registered with the Python Launcher. The bcrypt/passlib compatibility warning is addressed by pinning `bcrypt==4.0.1`.

## Docker Compose (local development)

From `medikart\backend`, copy `.env.example` to `.env`, replace `SECRET_KEY`,
`MYSQL_PASSWORD`, and `MYSQL_ROOT_PASSWORD`, then start the API and MySQL:

```powershell
Copy-Item .env.example .env
docker compose up --build
```

The API is available at http://127.0.0.1:8000 and the OpenAPI UI at
http://127.0.0.1:8000/docs. MySQL data persists in the
`medikart_mysql_data` volume, and uploaded product images persist in the
`medikart_uploads` volume across container recreation.

## Production configuration template

The production files are a self-hosted Docker template, not an automatic cloud
deployment. Copy `backend\.env.production.example` to
`backend\.env.production`, replace every placeholder, set the exact public
frontend origin, and URL-encode special characters in the MySQL password inside
`DATABASE_URL`. Generate a random `SECRET_KEY`, set production Razorpay
credentials and a separate webhook secret, and verify your GST/shipping values.
Production startup rejects SQLite, placeholder/weak Razorpay credentials,
simulator payment mode, and wildcard CORS origins.

From `medikart\backend`, start the production stack with:

```powershell
Copy-Item .env.production.example .env.production
docker compose --env-file .env.production -f docker-compose.production.yml up -d --build
```

The API port is bound to localhost; put it behind a TLS-enabled reverse proxy
and forward requests to `127.0.0.1:8000`. Configure the Razorpay webhook URL as
`https://<your-api-domain>/api/payments/razorpay/webhook`. Startup applies the
tracked, idempotent schema upgrades and creates missing tables; review any new
schema changes and backups before applying them to an existing production
database. Back up the MySQL volume and uploads volume independently and test
restoring them. No cloud account, domain, provider keys, or production secrets
are included, so a live deployment still requires those resources.

## Tests

```powershell
cd .\medikart\backend
.\venv\Scripts\python.exe -m pytest -v
```

The backend tests also run on pushes and pull requests with the GitHub Actions
workflow at `.github\workflows\backend-tests.yml`.

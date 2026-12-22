# Bean & Byte Café

Bean & Byte is a responsive café ordering and management application. Customers can browse a multi-category menu, customize products, place demo orders and track status. Managers can maintain the menu, manage orders and shifts, view sales summaries, and export completed sales.

## Features

- Seven menu categories: coffee and beverages; tea and hot drinks; milkshakes and juices; burgers and sandwiches; pizza and pasta; snacks and sides; cakes and desserts.
- Searchable, filterable menu with product details, availability and catalog-configured customizations.
- Customer registration, login, order history and status tracking.
- Manager-only menu CRUD, order queue/status updates, dashboard, popular items, shift records and sales reports.
- Server-calculated order totals based on MongoDB menu prices and customization prices. Client-submitted prices are ignored.
- Cash, card and UPI selection with a demo-only payment status. No payment is charged or processed.
- Gzip-compressed CSV export using Node.js readable, transform and gzip streams.
- Application request logs written with Node.js `fs`.

## Technology

- React 19, JSX, Vite and Tailwind CSS
- Node.js, Express and `express-validator`
- MongoDB Atlas with Mongoose (the only application database)
- JWT authentication and bcryptjs password hashing
- CommonJS modules in the Node.js backend; the React/Vite frontend keeps its standard ES-module imports.

## Project structure

```text
server.js          Express setup and the required MongoDB connection
seed.js            Standalone MongoDB menu and manager seed script
controllers/       Authentication, menu, order and reporting logic
middleware/        JWT authorization, request logging and error handling
models/            User, MenuItem, Order, PosTransaction and ShiftRecord
routes/            Auth, menu, order, manager and report endpoints
src/               React storefront, cart, order tracking and manager dashboard
data/seedData.js   Sample café menu and optional manager account data
utils/             Reusable JWT, response and order-pricing helpers
postman/           Importable collection and environment
reports/           Reserved for report outputs
```

Backend files use `require()` and `module.exports`, with traditional `function` callbacks. The frontend remains unchanged and uses Vite's normal module loading.

## MongoDB and environment setup

1. Install Node.js 20.19+ (or a current supported LTS release) and create a MongoDB Atlas cluster.
2. In Atlas, create a database user and allow your development IP address in Network Access.
3. Copy `.env.example` to `.env`:

   ```powershell
   Copy-Item .env.example .env
   ```

4. Set `MONGODB_URI` to the Atlas connection string and replace `JWT_SECRET` with a private random value. Generate one with:

   ```powershell
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

5. To provision a manager account, set `DEMO_MANAGER_NAME`, `DEMO_MANAGER_EMAIL`, and a strong `DEMO_MANAGER_PASSWORD` in `.env`. The seed script creates that manager only when the email is not already present. Customer accounts are created through registration.
6. If Node.js reports `querySrv ETIMEOUT`, you can set `MONGO_DNS_SERVERS=8.8.8.8` (or a DNS resolver allowed on your network). This changes DNS servers for the Node.js process; leave it blank to use the system default.
7. Optionally set `SALES_TAX_RATE` as a decimal fraction (for example `0.05` for 5%). The default is zero.

Never commit `.env`, MongoDB credentials, or a real JWT secret. `server.js` validates the JWT secret, connects to MongoDB, and creates model indexes before opening the HTTP port. If the connection fails, the server prints the error and does not start. The standalone seed command also connects to MongoDB and exits with an error if it cannot connect.

## Install, seed and run

```powershell
npm install
npm run seed
npm run dev
```

The seed command runs `seed.js`, adding 23 realistic menu items across all seven categories without deleting existing menu entries or users. It can migrate existing MongoDB `drinks` and `orders` documents to the café models. It does not create fixed demo credentials.

Open `http://localhost:3000`. Useful scripts:

```powershell
npm run lint
npm test
npm run build
npm start
```

For the production server, build first and set `NODE_ENV=production` in the environment before `npm start`.

## Authentication and authorization

- Registration always creates a `customer`; a request cannot self-assign the manager role.
- Passwords are hashed with bcryptjs. Password hashes are excluded from normal user queries and API responses.
- Protected routes accept `Authorization: Bearer <JWT>`.
- Menu reads are public. Menu writes, all-order access, manager reports and shift operations require the manager role.
- Customers can only fetch their own order history.

## API

Responses use `{ "success": true|false, "data": ..., "message": ... }`.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | API and MongoDB health |
| POST | `/api/auth/register` | Public | Register a customer |
| POST | `/api/auth/login` | Public | Login |
| GET | `/api/auth/me` | Signed in | Current token profile |
| GET | `/api/menu` | Public | List/search/filter menu (`search`, `category`, `isIced`, `sort`) |
| GET | `/api/menu/:id` | Public | Menu item details |
| POST | `/api/menu` | Manager | Add menu item |
| PUT/PATCH | `/api/menu/:id` | Manager | Update menu item |
| DELETE | `/api/menu/:id` | Manager | Delete menu item |
| POST | `/api/orders` | Customer | Place an order |
| GET | `/api/orders/my` | Signed in | Own order history |
| GET | `/api/manager/orders` | Manager | Order queue (optional `status`) |
| PUT | `/api/manager/orders/:id/status` | Manager | Update order status |
| GET | `/api/manager/summary` | Manager | Sales, order counts and popular items |
| GET/POST | `/api/manager/shifts` | Manager | List or start shifts |
| PATCH | `/api/manager/shifts/:id/close` | Manager | Close a shift |
| GET | `/api/manager/sales/export` | Manager | Stream gzip-compressed completed-sales CSV |

Compatibility report endpoints are also available at `/api/reports/summary`, `/api/reports/shift-logs`, `/api/reports/shift-log` and `/api/reports/export`.

Order items use `menuItemId` (the older `drinkId` key is also accepted), `quantity`, and optional customization selections. The API stores product name and price snapshots, subtotal, configured tax, total, payment method/status and order status. Valid statuses are `Pending`, `Confirmed`, `Preparing`, `Ready`, `Completed` and `Cancelled`. Updating status does not create another POS transaction; each POS transaction has one unique order reference.

## Postman

1. Import `postman/Bean-and-Byte-Cafe.postman_collection.json` and `postman/Bean-and-Byte-Cafe.postman_environment.json`.
2. Select the imported environment and set `baseUrl` if needed.
3. Set `managerEmail` and `managerPassword` to the manager account provisioned in `.env`.
4. Run **Health Check**, **Register Customer**, **Customer Login**, and **Manager Login**. Successful login scripts capture `customerToken` and `managerToken`.
5. Run **Get All Menu Items** to capture `menuItemId`, then place an order. The collection captures `orderId` and created menu/shift IDs for later requests.
6. Manager requests cover menu CRUD, order queue/status, dashboard, shift records and gzip export. Negative requests cover missing authorization, customer access to manager routes, invalid inputs and incorrect credentials.

The collection includes demo payment selection only; it does not connect to a payment provider.

## Build and verification

`npm run lint` checks JavaScript syntax for the CommonJS server, models, middleware, controllers, routes, seed scripts, tests and Vite configuration. `npm test` runs focused server-side order pricing tests. `npm run build` creates the Vite production bundle. API/database workflows can be exercised with the included Postman collection when a reachable MongoDB Atlas URI and configured manager credentials are available.

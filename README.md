# AquaPure Commerce

Production-grade Water Purifier E-Commerce platform featuring a **Customer Storefront**, **Authorized Dealer B2B Portal**, **Enterprise Admin Web Dashboard**, **React Native Expo Android App (`mobile/`)**, **Cloud Firestore + Firebase Auth**, **Razorpay Test Mode** with server-side HMAC verification, **Cloudinary** media signing, and **OpenStreetMap** location pinning.

## 1. Architecture Overview
- **Web Frontend & Admin Console (`src/`)**: React 19, Vite, TypeScript, Tailwind CSS v4, Leaflet (OpenStreetMap), Recharts.
- **Trusted Security Backend (`server.ts`)**: Express server handling Razorpay Test Mode order creation (`/api/payments/create-order`), server-side HMAC-SHA256 signature verification (`/api/payments/verify`), Cloudinary signed uploads (`/api/media/signature`), and Firebase ID token validation.
- **Database & Security (`firebase-blueprint.json`, `firestore.rules`, `firestore.indexes.json`)**: 14 Cloud Firestore collections (`users`, `products`, `categories`, `carts`, `wishlists`, `orders`, `dealers`, `serviceBookings`, `notifications`, `coupons`, `reviews`, `banners`, `inventory`, `adminLogs`) protected by RBAC and strict schema validation.
- **Android Mobile App (`mobile/`)**: React Native + Expo + TypeScript with Customer Bottom Tabs, Dealer Approval Gate, OpenStreetMap WebView picker, FCM push notifications (`expo-notifications`), and EAS Build configs (`mobile/eas.json`).

## 2. Environment Setup
Copy `.env.example` to `.env` and populate your test/development keys (never commit `.env` or put secret keys in `VITE_*` variables):
```bash
cp .env.example .env
```
Required server-side secrets:
- `RAZORPAY_KEY_ID` & `RAZORPAY_KEY_SECRET` (Razorpay Test Mode keys; when omitted in local preview, the backend runs a server-tracked Razorpay Test Mode sandbox that still enforces real HMAC-SHA256 verification).
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (for Admin Cloudinary product image uploads).

## 3. Running Locally (Web + Backend)
```bash
npm install
npm run dev
```
The Express + Vite server runs on `http://localhost:3000`.

### Seeding the 52-Product Sample Catalog
1. Open the **Admin Console** tab in the top navigation bar.
2. Sign in with the bootstrapped administrator Google account (`madhavand734@gmail.com`).
3. Click **Seed 52 Products to Firestore** to populate all 52 sample water purifiers, commercial RO plants, dispensers, filters, pumps, categories, inventory records, coupons (`AQUA10`, `PURE500`, `DEALERBULK15`), and banners.

## 4. Security Verification & Linting
```bash
npm run lint
npm run build
npx eslint firestore.rules
```

## 5. Deploying Admin Web Dashboard to Vercel
1. Connect this repository to Vercel.
2. Add the environment variables from `.env.example` in Vercel Project Settings.
3. `vercel.json` is preconfigured with `npm run build` -> `dist/` and SPA/API routing.

## 6. Building Android Apps with Expo & EAS
```bash
cd mobile
npm install
npx eas login
npm run build:preview   # Generates installable Android APK
npm run build:prod      # Generates Google Play Store AAB
```
Before running `build:prod`, configure your Firebase `google-services.json` for FCM Android push notifications in `mobile/app.json`.

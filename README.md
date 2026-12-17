# 👑 Rulss Royal — POS & QR Ordering System

![Logo Rulss Royal](public/logo.png)

**Aplikasi POS & pemesanan menu melalui QR meja untuk UMKM kuliner.**

Rulss Royal adalah sistem point-of-sale dan pemesanan berbasis QR meja: pelanggan memindai QR, memilih menu, dan mengirim pesanan tanpa akun; kasir memproses walk-in POS; dapur memantau antrian lewat KDS; owner mengelola katalog, meja, reservasi, staf, dan laporan penjualan dalam satu dashboard multi-role dengan pembatasan akses tenant/outlet.

**Live demo:** [https://rulss-royal.vercel.app](https://rulss-royal.vercel.app)

## Informasi Tugas

| | |
|---|---|
| Live Demo Vercel | [https://rulss-royal.vercel.app](https://rulss-royal.vercel.app) |

### Akun Demo (tenant `rulss-royal`)

| Peran | Email | Password | Halaman tujuan setelah login |
|---|---|---|---|
| Owner | `admin@rulssroyal.com` | `admin123` | `/dashboard` |
| Kasir | `kasir@rulssroyal.com` | `kasir123` | `/dashboard/kasir` |
| Dapur | `dapur@rulssroyal.com` | `dapur123` | `/dashboard/kds` |

Tujuan awal login mengikuti `roleHome()` di `lib/auth/roles.ts` (smart redirect berdasarkan peran utama). Kode tenant pada form login: `rulss-royal`.

## 1. Ringkasan Fitur Utama

| Modul | Yang tersedia di repo |
|---|---|
| **Pemesanan QR Meja** | Halaman publik `/p/[tableId]?token=...` memverifikasi token QR (bcrypt terhadap `qrTokenHash`), menampilkan katalog outlet yang benar, dan membuat pesanan lewat server action `createPublicOrderAction` (snapshot harga, validasi stok, nomor urut harian, transaksi atomik). |
| **Manajemen Meja & QR Code** | CRUD meja di `/dashboard/meja`, dialog generate/tampilkan QR (`TableQrDialog`, `table-qr-helper`), status aktif/nonaktif, API `/api/v1/dashboard/tables`. |
| **Manajemen Menu/Kategori & Auto-Deduct Stok** | Katalog di `/dashboard/kategori` dan `/dashboard/menu` (create/edit/arsip kategori, CRUD menu, dialog stok cepat). Saat pesanan dibuat, stok di-decrement atomik di dalam transaksi (`reserveStock` dengan `stock: { gte, decrement }` di `lib/services/order-create.service.ts`), bukan setelah status selesai. |
| **Kasir POS & Pesanan Live** | POS walk-in di `/dashboard/kasir` (`KasirDirectClient`) dengan batas stok per item; daftar & transisi status pesanan di `/dashboard/pesanan` (RECEIVED → PREPARING → READY → COMPLETED / CANCELLED) dengan optimistic version. |
| **KDS Dapur** | Papan dapur di `/dashboard/kds`: poll otomatis tiap 4 detik, channel Supabase Realtime (`postgres_changes` INSERT/UPDATE), notifikasi suara bel pesanan baru (`kds-sound.ts`), filter status, timer tunggu. |
| **Laporan Penjualan & Ekspor CSV** | Ringkasan & chart di `/dashboard/laporan`; ekspor `GET /api/v1/reports/export` (hanya OWNER) menghasilkan CSV dengan **UTF-8 BOM** (`\uFEFF`) dan **pemisah `;`** agar rapi di Excel Indonesia, waktu Asia/Jakarta. |
| **Reservasi Publik & Admin** | Form publik `/reservasi` (kode booking, data pelanggan, jam reservasi); panel admin `/dashboard/reservasi` dengan alokasi meja, proteksi bentrok jadwal **2 jam** (`TABLE_CONFLICT_WINDOW_MS`), dan tautan WhatsApp (`wa.me`) dari nomor pelanggan. API `/api/v1/reservations` (OWNER/KASIR). |
| **Multi-Role Access Control (MRAC) & Manajemen Staf** | Peran `OWNER`, `KASIR`, `DAPUR` dengan allowlist rute, smart redirect login, halaman 403; manajemen staf di `/dashboard/staf` (hanya OWNER) beserta assignment role & outlet. |

## 2. Tech Stack & Infrastruktur

| Kategori | Teknologi | Versi (`package.json`) | Fungsi |
|---|---|---|---|
| Framework / UI | Next.js App Router | `next` 15.5.26 | Routing server, layout, server actions, API routes |
| | React | `react` / `react-dom` 19.1.0 | Rendering UI |
| Styling & Charting | Tailwind CSS | `tailwindcss` ^4 | Utility-first styling |
| | Recharts | `recharts` ^3.10.1 | Chart tren pendapatan/laporan |
| | Lucide React | `lucide-react` 1.51.0 | Ikon UI |
| | CVA / clsx / tailwind-merge | 0.7.1 / 2.1.1 / 3.7.0 | Variants & merge class |
| | Radix UI | `react-dialog` 1.1.23, `react-label` 2.1.15, `react-slot` 1.3.3 | Primitif aksesibel (dialog, label) |
| Validasi & Form | React Hook Form | `react-hook-form` 7.89.0 | State form |
| | Hookform Resolvers | `@hookform/resolvers` 5.9.1 | Jembatan RHF ↔ Zod |
| | Zod | `zod` ^3.24.2 | Skema validasi request/validator |
| Autentikasi & Keamanan | NextAuth (Auth.js) | `next-auth` 5.0.0-beta.32 | Login Credentials, JWT session (8 jam) |
| | bcryptjs | `bcryptjs` ^3.0.3 | Hash password staf & verifikasi token QR |
| | Custom guards | di repo | Edge middleware, layout guard DB, `requireRole` / `requirePermission` |
| Server state | TanStack Query | `@tanstack/react-query` 5.104.1 | Cache/fetch data dashboard & KDS |
| Database & ORM | Prisma | `prisma` / `@prisma/client` ^6.19.3 | Schema, migration, query terstruktur |
| | PostgreSQL (Supabase) | via koneksi `DATABASE_URL` | Penyimpanan utama data tenant/outlet/order |
| Realtime (KDS) | Supabase JS | `@supabase/supabase-js` ^2.119.0 | Channel Realtime `postgres_changes` untuk push pesanan baru |
| Testing | Vitest | `vitest` ^3.0.7 | Unit/DOM test |
| | Testing Library | `react` 16.3.3, `jest-dom` 7.0.1, `user-event` 14.6.7 | Interaksi komponen |
| | jsdom / coverage | 25.0.0 / `@vitest/coverage-v8` ^3.0.7 | Lingkungan DOM & laporan coverage |
| Tooling | TypeScript | `typescript` ^6.0.3 | Type safety strict |
| | ESLint / Prettier | 9.21.0 / ^3.5.3 (+ plugin Tailwind) | Lint & format |
| | tsx | `tsx` ^4.23.15 | Menjalankan seed Prisma |
| Hosting / Infrastruktur | Vercel | deploy live demo | Hosting Next.js production (HTTPS) |
| | Supabase PostgreSQL | Connection **Pooler port 6543** vs **Direct port 5432** | Pooler 6543 untuk workload serverless/Vercel (banyak koneksi pendek); Direct 5432 untuk `prisma db push` / `migrate deploy` lokal atau sesi panjang. Kunci koneksi: `DATABASE_URL` (utama) dan `DIRECT_URL` (direct session) di `.env`. |

Node.js 24 LTS dipakai pada lingkungan pengembangan. Ikuti versi yang dikunci di `package.json` dan lockfile.

## 3. Blueprint Arsitektur & Alur Sistem

### Diagram 1: Arsitektur Sistem (Layered Architecture)

```mermaid
flowchart TB
    subgraph CLIENT["Client / Edge User"]
        HP["Pelanggan HP<br/>Scan QR Meja"]
        KSR["Kasir<br/>POS Walk-in"]
        DPS["Dapur<br/>KDS Board"]
        OWN["Owner<br/>Dashboard & Laporan"]
    end

    subgraph EDGE["Edge Middleware (middleware.ts)"]
        MW["NextAuth JWT check<br/>+ canAccessRole()<br/>matcher: /dashboard/*, /login<br/>x-pathname header"]
    end

    subgraph APP["Next.js 15 App Router"]
        LG["Server Layout Guard<br/>app/dashboard/layout.tsx<br/>resolveActiveRole() dari DB"]
        SA["Server Actions<br/>order, menu, meja,<br/>reservasi, staf, auth"]
        API["REST API /api/v1/*<br/>catalog, dashboard/tables,<br/>kds/orders, reservations,<br/>reports/export"]
        PUB["Halaman Publik<br/>/p/[tableId] + token<br/>/reservasi"]
    end

    subgraph DATA["Data Layer"]
        PR["Prisma ORM"]
        PG[("Supabase PostgreSQL<br/>Pooler :6543 | Direct :5432")]
    end

    HP --> PUB
    KSR --> SA
    DPS --> API
    OWN --> SA
    PUB --> SA
    MW -->|"lolos / ditolak 403"| LG
    LG --> SA
    LG --> API
    SA --> PR
    API --> PR
    PUB --> PR
    PR --> PG
```

### Diagram 2: Alur Operasional End-to-End

```mermaid
flowchart LR
    A["Scan QR Meja<br/>/p/[tableId]?token="] --> B["Menu Publik<br/>pilih item + qty"]
    C["Form /reservasi<br/>booking meja"] --> D["Reservasi PENDING<br/>kode booking + WA"]

    B --> E{"Kirim Pesanan<br/>createPublicOrderAction"}
    E -->|"validasi token,<br/>harga dari server"| F["Order tersimpan<br/>RECEIVED (transaksi atomik)"]
    F --> G["Auto-deduct stok<br/>MenuItem.stock decrement<br/>saat order DIBUAT"]

    G --> H{"Sumber order"}
    H -->|QR_TABLE| I["Pesanan masuk<br/>dashboard / KDS"]
    H -->|CASHIER| J["POS kasir walk-in<br/>/dashboard/kasir"]

    I --> K["KDS /dashboard/kds<br/>poll 4dtk + Realtime + suara"]
    J --> L["Status pesanan<br/>/dashboard/pesanan"]
    K --> L
    L --> M["COMPLETED / CANCELLED<br/>transisi status + version check"]

    M --> N["Rekap /dashboard/laporan"]
    N --> O["Ekspor CSV<br/>UTF-8 BOM + pemisah ;<br/>/api/v1/reports/export"]

    D --> P["Admin /dashboard/reservasi<br/>konfirmasi, alokasi meja,<br/>bentrok jadwal 2 jam"]
```

### Diagram 3: Blueprint Basis Data (ERD Ringkas)

```mermaid
erDiagram
    Tenant ||--o{ Outlet : has
    Tenant ||--o{ User : employs
    Tenant ||--o{ Role : defines
    Tenant ||--o{ MenuCategory : owns
    Tenant ||--o{ MenuItem : owns
    Tenant ||--o{ CustomerOrder : owns
    Tenant ||--o{ ActivityLog : records

    Outlet ||--o| OutletSetting : configures
    Outlet ||--o{ DiningTable : has
    Outlet ||--o{ UserOutlet : grants
    Outlet ||--o{ MenuCategory : scopes
    Outlet ||--o{ MenuItem : scopes
    Outlet ||--o{ CustomerOrder : receives
    Outlet ||--o{ Reservation : books
    Outlet ||--o{ ActivityLog : records

    User ||--o{ UserRole : has
    User ||--o{ UserOutlet : assigned
    User ||--o{ CustomerOrder : creates
    User ||--o{ ActivityLog : performs

    Role ||--o{ RolePermission : grants
    Role ||--o{ UserRole : held_by
    Permission ||--o{ RolePermission : granted_via

    MenuCategory ||--o{ MenuItem : contains
    MenuItem ||--o{ OrderItem : line_of
    DiningTable ||--o{ CustomerOrder : seats
    DiningTable ||--o{ Reservation : reserved_as
    CustomerOrder ||--o{ OrderItem : includes
```

Model enum pendukung di `prisma/schema.prisma`:

- `OrderSource`: `CASHIER`, `QR_TABLE`
- `OrderStatus`: `RECEIVED`, `PREPARING`, `READY`, `COMPLETED`, `CANCELLED`
- `ReservationStatus`: `PENDING`, `CONFIRMED`, `SEATED`, `CANCELLED`, `COMPLETED`

## 4. Arsitektur Keamanan & Matriks Hak Akses (MRAC)

### Proteksi 3 Lapis

| Lapis | Lokasi | Mekanisme |
|---|---|---|
| **1. Edge Middleware (JWT)** | `middleware.ts` | NextAuth membangun sesi dari cookie JWT. Request `/dashboard/*` tanpa sesi diarahkan ke `/login`. Cek allowlist peran via `canAccessRole()`. Path ditolak di-redirect ke `/dashboard/akses-ditolak?dari=<pathname>`. Header `x-pathname` diteruskan ke server. Matcher: `/dashboard/:path*` dan `/login`. `/login` dan `/dashboard/akses-ditolak` dikecualikan agar redirect tidak loop. |
| **2. Server Layout Guard (DB)** | `app/dashboard/layout.tsx` | Lapis kedua membaca `x-pathname`, memanggil `resolveActiveRole()` (peran utama dari database, bukan klaim JWT lama), lalu ulang cek `canAccessRole()`. Jika ditolak → redirect 403. Sesi hilang → `/login`. Guard ini yang membuat penurunan peran langsung berlaku. |
| **3. API / Action Guard** | `lib/auth/authorization.ts` + route/action | `requireAuth` / `requireActiveUser` (user & tenant aktif), `requireOutletAccess` (keanggotaan `UserOutlet`), `requirePermission(key)` (tabel `RolePermission`), `requireRole(...allowed)` (peran utama DB). Contoh: `/api/v1/reports/export` → OWNER saja; `/api/v1/kds/orders` → OWNER/DAPUR; `/api/v1/reservations` → OWNER/KASIR; manajemen staf → OWNER. |

### Matriks izin rute dashboard (`lib/auth/roles.ts`)

| Rute (prefix) | OWNER | KASIR | DAPUR | Catatan |
|---|---|---|---|---|
| `/dashboard` (semua sub-rute) | Ya | Terbatas | Terbatas | OWNER match prefix `/dashboard` |
| `/dashboard/kasir` | Ya | Ya | Tidak | POS walk-in |
| `/dashboard/pesanan` | Ya | Ya | Ya | Daftar & transisi status |
| `/dashboard/reservasi` | Ya | Ya | Tidak | Panel reservasi |
| `/dashboard/meja` | Ya | Ya | Tidak | Meja & QR |
| `/dashboard/kds` | Ya | Tidak | Ya | Papan dapur |
| `/dashboard/akses-ditolak` | Ya | Ya | Ya | Halaman 403 selalu dapat dibuka |
| Smart redirect setelah login | `/dashboard` | `/dashboard/kasir` | `/dashboard/kds` | `ROLE_HOME_MAP` → `resolveLoginRedirect()` |
| Halaman 403 | `/dashboard/akses-ditolak?dari=<path>` | sama | sama | Tombol kembali ke `roleHome()` peran aktif |

Catatan: sub-rute lain di bawah `/dashboard` (kategori, menu, laporan, staf, dst.) untuk KASIR/DAPUR tidak masuk allowlist sehingga jatuh ke 403, kecuali sudah termasuk di baris atas. Nav hanya menampilkan item yang boleh dibuka peran tersebut (`canRoleSeePath`).

### Permission seed (`prisma/seed.ts`)

| Peran | Permission key |
|---|---|
| OWNER | `dashboard.view`, `orders.view`, `orders.manage`, `menu.view`, `menu.manage`, `tables.view`, `tables.manage`, `users.view`, `users.manage`, `reports.view`, `settings.manage` |
| KASIR | `dashboard.view`, `orders.view`, `orders.manage`, `menu.view`, `tables.view` |
| DAPUR | `dashboard.view`, `orders.view`, `orders.manage` |

## 5. Peta Rute & Struktur Direktori Utama

### Peta rute

| Kelompok | Rute | Akses |
|---|---|---|
| Publik | `/` | Landing |
| Publik | `/p/[tableId]?token=...` | Menu QR meja (token diverifikasi server) |
| Publik | `/reservasi` | Form reservasi pelanggan |
| Auth | `/login` | Login pengelola (tenant + email + password) |
| Demo | `/demo/operasional` | Demo operasional |
| Dashboard | `/dashboard` | Shell, ringkasan, pilih outlet |
| Dashboard | `/dashboard/kasir` | POS walk-in (KASIR+) |
| Dashboard | `/dashboard/pesanan` | Pesanan masuk & status (OWNER/KASIR/DAPUR) |
| Dashboard | `/dashboard/kds` | Kitchen display (OWNER/DAPUR) |
| Dashboard | `/dashboard/meja` | Meja & QR (OWNER/KASIR) |
| Dashboard | `/dashboard/menu`, `/dashboard/kategori` | Katalog (OWNER) |
| Dashboard | `/dashboard/laporan` | Laporan & chart (OWNER) |
| Dashboard | `/dashboard/reservasi` | Admin reservasi (OWNER/KASIR) |
| Dashboard | `/dashboard/staf` | Manajemen staf (OWNER) |
| Dashboard | `/dashboard/akses-ditolak` | 403 (semua peran) |
| API v1 | `GET /api/v1/catalog/categories` | List kategori management |
| API v1 | `GET /api/v1/catalog/menu-items` | List menu management |
| API v1 | `GET /api/v1/dashboard/tables` | List meja |
| API v1 | `GET /api/v1/kds/orders` | Pesanan KDS (OWNER/DAPUR) |
| API v1 | `GET, POST /api/v1/reservations` | Reservasi (OWNER/KASIR) |
| API v1 | `GET /api/v1/reports/export` | Ekspor CSV laporan (OWNER) |
| Auth API | `/api/auth/[...nextauth]` | Handler NextAuth |

### Struktur direktori

```text
app/
  (auth)/login/           # Form & action login
  api/
    auth/[...nextauth]/   # NextAuth handler
    v1/
      catalog/            # categories, menu-items
      dashboard/tables/   # list meja
      kds/orders/         # pesanan KDS
      reservations/       # reservasi
      reports/export/     # ekspor CSV
  dashboard/
    layout.tsx            # Server layout guard (DB role)
    kasir/  pesanan/  kds/  meja/
    menu/   kategori/ laporan/ reservasi/
    staf/   akses-ditolak/  components/
  p/[tableId]/            # Halaman publik QR + server action order
  reservasi/              # Form reservasi publik
  demo/operasional/
lib/
  auth/                   # roles, authorization, login-redirect
  services/               # domain services (order, menu, kds, reservasi)
  order/                  # pricing, context, errors, status
  dashboard/              # report, csv, navigation, analytics
  validators/             # skema Zod
  api/                    # client fetch API
  reservation/            # conflict 2 jam, booking code, time
  utils/                  # whatsapp, format rupiah, cn
prisma/
  schema.prisma
  seed.ts
  migrations/
tests/unit/
public/logo.png
middleware.ts
auth.ts  auth.config.ts
```

## 6. Panduan Instalasi Lokal & Environment Variables

### Prasyarat

- Node.js 24 LTS dan pnpm
- PostgreSQL 16 (lokal) atau koneksi Supabase

### Environment variables (hanya nama key)

Salin ke `.env` / `.env.local`. **Jangan commit isi file env, password, atau URL koneksi produksi.**

| Key | Dipakai untuk |
|---|---|
| `DATABASE_URL` | Koneksi utama Prisma/Next (untuk Vercel/serverless gunakan port pooler **6543** Supabase bila memakai Transaction Pooler) |
| `DIRECT_URL` | Koneksi **direct** port **5432** untuk `prisma db push` / `migrate deploy` yang butuh sesi langsung (Prisma memakai ini saat datasource mendefinisikan `directUrl`) |
| `NEXTAUTH_SECRET` | Secret sesi NextAuth |
| `NEXTAUTH_URL` | Base URL aplikasi untuk callback auth |
| `NEXT_PUBLIC_SUPABASE_URL` | URL proyek Supabase (client Realtime KDS) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Anon key Supabase untuk channel Realtime |

Catatan:

- Prefix `NEXT_PUBLIC_` hanya untuk key yang memang diekspos ke browser.
- Jangan menaruh secret di key `NEXT_PUBLIC_*`.
- `prisma.config.ts` membaca `DATABASE_URL` via `env("DATABASE_URL")`.
- Setup lokal baru: `npx prisma db push` (memakai `DATABASE_URL` / `DIRECT_URL` sesuai konfigurasi datasource). Production: `pnpm exec prisma migrate deploy` sebagai release operation terkontrol.

### Langkah instalasi

```powershell
pnpm install --frozen-lockfile
# siapkan isi .env sesuai tabel key di atas
npx prisma db push
npx prisma db seed   # menjalankan prisma/seed.ts sesuai kunci "prisma.seed" di package.json
pnpm dev
```

Buka `http://localhost:3000`, login dengan akun demo di atas.

### Perintah verifikasi

```powershell
pnpm run typecheck      # tsc --noEmit
pnpm run lint           # next lint
pnpm test               # vitest run
pnpm run test:coverage  # vitest run --coverage
pnpm run build          # prisma generate && next build
pnpm run format:check   # prettier --check .
```

### Perintah Prisma

```powershell
pnpm run prisma:validate
pnpm run prisma:generate
pnpm run prisma:format
```

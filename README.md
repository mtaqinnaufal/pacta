# Pacta

**AI Agent Penjaga *Scope* Kontrak & Arus Kas *Freelancer* Digital Indonesia**

[![Next.js](https://img.shields.io/badge/Next.js-16.5.3-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3.1-149ECA?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3.3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Vercel AI SDK](https://img.shields.io/badge/Vercel_AI_SDK-7.1.23-000000?logo=vercel&logoColor=white)](https://sdk.vercel.ai/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%2B_RLS-3FCF8E?logo=supabase&logoColor=white)](https://supabase.com/)
[![Google Gemini](https://img.shields.io/badge/Google_Gemini-%40ai--sdk%2Fgoogle-4285F4?logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-F59E0B.svg)](#9-license--acknowledgments)

Pacta adalah aplikasi web *agentic* yang mengubah dokumen kontrak kerja (PDF/SOW) pasif menjadi aturan aktif untuk mendeteksi *scope creep*, menghitung estimasi biaya tambahan secara deterministik, menyusun draf negosiasi diplomatis dalam 3 pilihan nada bahasa Indonesia, serta mengeksekusi dokumen *Change Order*, *Invoice*, tautan pembayaran **Midtrans Sandbox**, **Client Portal** publik, dan email resmi via **Resend** setelah mendapat persetujuan manusia (*Human-in-the-Loop*).

- **Live Deployment:** `https://<custom-domain-atau-vercel-url>` *(tautan produksi/custom domain akan diperbarui segera setelah deployment Vercel aktif)*
- **Repositori Publik:** `https://github.com/mtaqinnaufal/pacta`
- **Status Proyek:** Siap MVP (*Tech League 2026 — Cabang Software Development, GDGoC IPB University*)

> [!NOTE]
> Seluruh data demo, proyek, kontrak, klien, serta transaksi pembayaran di aplikasi ini **100% sintetis (*dummy*)** dan menggunakan mode **Midtrans Sandbox** tanpa melibatkan uang asli.

---

## 2. Key Features

### 5 Fitur Inti (`F1`–`F5`)

1. **Contract & SOW Vault + Structured Clause Parser (`F1`)**
   Mengunggah kontrak PDF (maks. 5 MB, diekstrak dengan `unpdf`) atau menempel teks SOW, mengekstrak *deliverable*, batasan eksklusi, kuota revisi, tarif lembur, dan termin pembayaran secara terstruktur menggunakan Google Gemini + skema `zod`, lalu menampilkan editor verifikasi sebelum mengunci *baseline* (`ACTIVE_BASELINE`).
2. **Scope-Creep Audit & Task Decomposition Agent (`F2`)**
   Menerima permintaan klien (tempel teks WhatsApp/email/catatan rapat atau masuk dari *Client Portal*), memecah penyelidikan menjadi sub-tugas terstruktur, memanggil *tools* basis data dan kalkulator biaya deterministik, menampilkan **Live Tool-Calling Trace** via *Server-Sent Events* (SSE), serta memverifikasi kutipan pasal secara verbatim terhadap `contract_clauses`.
3. **Human-in-the-Loop (HITL) Approval & Tone Negotiation Center (`F3`)**
   Menahan seluruh aksi berisiko tinggi pada status `PAUSED_FOR_HUMAN` (`PENDING_APPROVAL`). Pengguna dapat menyunting parameter bisnis (jam, tarif, diskon, tenggat baru), beralih antar 3 nada bahasa Indonesia (**Hangat**, **Profesional**, **Tegas**), lalu memilih **Approve & Execute**, **Reject with Feedback** (memicu perencanaan ulang draf), atau **Dismiss**.
4. **Change Order, Invoice & Client Portal Execution Engine (`F4`)**
   Mengeksekusi aksi nyata pasca-persetujuan secara berurutan dan dapat diulang (*retry*): menyimpan *Change Order* & *Invoice* ke PostgreSQL, merender PDF resmi (`@react-pdf/renderer`) ke Supabase Storage, membuat tautan pembayaran **Midtrans Sandbox** (Snap/QRIS/VA), mengirim email transaksional melalui **Resend**, serta menerbitkan tautan **Client Portal** publik tanpa login (`/portal/[token]`).
5. **Overdue Cashflow Recovery, Audit Trail & 1-Click Demo Sandbox (`F5`)**
   Memindai *invoice* `UNPAID` yang melewati jatuh tempo (WIB) dengan eskalasi berjenjang (**H+1** ramah, **H+7** profesional, **H+14** tegas) melalui gerbang HITL, menyajikan dashboard dampak Rupiah terselamatkan (**Recharts**), *audit trail* *append-only*, serta tombol **1-Click Demo Login** dan **Reset Data Sandbox**.

### Pemetaan terhadap 4 Kriteria Agen AI Tech League 2026

| Kriteria Wajib | Implementasi Nyata di Pacta |
| :--- | :--- |
| **Beyond Text Generation** | Tidak berhenti pada respons teks: memicu *commit* database (`change_orders`, `invoices`), pembuatan berkas PDF server-side ke Supabase Storage, pembuatan tautan pembayaran Midtrans Sandbox, pengiriman email Resend, serta penerbitan Client Portal publik. |
| **Tool Calling / Action Execution** | Memanggil *tools* terprogram via Vercel AI SDK (`query_project_contract_baseline`, `get_revision_and_change_history`, `calculate_change_order_quote`, `pause_for_human_approval`, dan `query_overdue_invoices`) yang seluruhnya tercatat di `agent_tool_logs` beserta durasi dan argumen. |
| **Reasoning & Task Decomposition** | Memecah permintaan klien majemuk atau tugas pemulihan *overdue* menjadi langkah kerja berurutan, melakukan verifikasi *grounding* kutipan pasal verbatim, memisahkan item *in-scope* vs *out-of-scope*, serta menyiarkan progres *real-time* di **Live Tool-Calling Trace**. |
| **Human-in-the-Loop (HITL)** | *State machine* persisten di PostgreSQL yang menghentikan agen pada status `PAUSED_FOR_HUMAN` sebelum aksi eksternal berisiko tinggi (pengiriman tagihan/email/pembuatan *Change Order*) dapat dijalankan. Manusia memegang otorisasi penuh (*edit*, *approve*, *reject with feedback*, atau *dismiss*). |

---

## 3. Tech Stack

Seluruh versi berikut sesuai dengan [`package.json`](./package.json) aktual pada repositori ini:

| Lapisan | Teknologi / Paket | Versi (`package.json`) | Peran |
| :--- | :--- | :--- | :--- |
| Framework Web & API | `next` | `16.5.3` | App Router, Server Components, Route Handlers, `cacheComponents: true` |
| UI Library | `react` / `react-dom` | `19.3.1` | Antarmuka reaktif sisi server & klien |
| Bahasa Pemrograman | `typescript` | `^5` | *Type safety* menyeluruh |
| Styling & Desain | `tailwindcss` / `@tailwindcss/turbopack` | `4.3.3` | Styling utilitas dan konfigurasi tema responsif |
| Komponen UI | `shadcn` / `radix-ui` / `lucide-react` / `sonner` | `^4.24.1` / `^1.10.1` / `^1.98.0` / `^2.0.8` | Komponen aksesibel, ikon, dan notifikasi *toast* |
| Visualisasi Data | `recharts` | `^3.11.3` | Grafik dampak pendapatan & *overdue* di dashboard |
| AI Orchestration | `ai` | `^7.1.23` | Vercel AI SDK (*tool calling*, *structured output*, streaming) |
| Model AI | `@ai-sdk/google` | `^4.0.150` | Integrasi Google Gemini dengan rantai *fallback* model (`src/lib/ai/model.ts`) |
| Validasi Skema | `zod` | `^4.6.7` | Validasi payload API, skema ekstraksi kontrak, dan output agen |
| Database, Auth & Storage | `@supabase/supabase-js` / `@supabase/ssr` | `^2.121.0` / `^0.12.7` | PostgreSQL + Row Level Security (RLS), Supabase Auth, Storage PDF |
| Ekstraksi Teks PDF | `unpdf` | `^3.1.1` | Parsing dokumen kontrak PDF server-side |
| Generator PDF | `@react-pdf/renderer` | `^4.9.2` | Pembuatan dokumen PDF *Change Order* dan *Invoice* |
| Email Transaksional | `resend` | `^6.51.3` | Pengiriman email resmi berisi tautan *Client Portal* & tagihan |
| Pembayaran (Sandbox) | Midtrans Sandbox API | REST API (Snap) | Pembuatan *payment link* QRIS/VA & verifikasi webhook signature |
| Hosting & Serverless | Vercel | `vercel.json` (`maxDuration: 60`) | Deployment produksi & eksekusi API route AI/PDF |

---

## 4. System Prerequisites

- **Node.js** `>= 20.x` (teruji di **Node.js v26.15.1**)
- **npm** `>= 10.x` (teruji di **npm 12.2.3**)
- Akun **Supabase** dengan proyek PostgreSQL, Auth, dan Storage aktif
- **Google Gemini API Key** dari Google AI Studio
- Akun **Midtrans Sandbox** (*Server Key*, *Client Key*, dan *Signature Secret Key* mode Sandbox)
- Akun **Resend** dengan API Key aktif untuk pengiriman email transaksional
- Akun **Vercel** untuk deployment produksi *(opsional: custom domain sendiri)*

---

## 5. Environment Variables

Salin berkas [`.env.example`](./.env.example) menjadi `.env.local` dan lengkapi seluruh nilainya. **Jangan pernah** meng-commit `.env.local` atau menaruh nilai rahasia di repositori.

| Variabel | Scope | Wajib | Keterangan |
| :--- | :--- | :---: | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Publik / Server | Ya | URL proyek Supabase (`https://<project-ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publik / Server | Ya | *Publishable / anon key* proyek Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Server | Ya | *Service role key* Supabase untuk operasi admin, seed demo, dan webhook |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Server | Ya | API key Google Gemini untuk Vercel AI SDK |
| `MIDTRANS_IS_PRODUCTION` | Server | Ya | Wajib bernilai `false` selama pengujian & kompetisi (mode Sandbox) |
| `MIDTRANS_SERVER_KEY` | Server | Ya | *Server Key* Midtrans Sandbox untuk membuat transaksi Snap |
| `MIDTRANS_CLIENT_KEY` | Server / Klien | Ya | *Client Key* Midtrans Sandbox |
| `MIDTRANS_SIGNATURE_KEY` | Server | Ya | *Signature Secret Key* Midtrans Sandbox untuk verifikasi webhook (terpisah dari *Server Key*) |
| `RESEND_API_KEY` | Server | Ya | API key Resend untuk pengiriman email transaksional |
| `RESEND_FROM_EMAIL` | Server | Ya | Alamat pengirim terverifikasi atau `onboarding@resend.dev` untuk pengujian |
| `DEMO_EMAIL_OVERRIDE` | Server | Opsional | Alihkan seluruh email demo ke satu alamat uji bila domain Resend belum terverifikasi |
| `NEXT_PUBLIC_APP_URL` | Publik / Server | Ya | URL dasar aplikasi (`http://localhost:3000` untuk lokal, atau URL Vercel/custom domain) |
| `DEMO_ACCOUNT_EMAIL` | Server | Ya | Email akun demo sintetis untuk fitur *1-Click Demo Login* |
| `DEMO_ACCOUNT_PASSWORD` | Server | Ya | Kata sandi akun demo sintetis (disimpan hanya di environment server) |

---

## 6. Getting Started

### 1. Clone Repositori & Install Dependensi

```bash
git clone https://github.com/mtaqinnaufal/pacta.git
cd pacta
npm ci
```

*(Gunakan `npm install` jika Anda sengaja memperbarui dependensi di luar `package-lock.json`.)*

### 2. Konfigurasi Environment Variables

```bash
# macOS / Linux / Git Bash
cp .env.example .env.local

# Windows PowerShell
Copy-Item .env.example .env.local
```

Isi seluruh variabel di `.env.local` sesuai tabel pada bagian [5. Environment Variables](#5-environment-variables).

### 3. Terapkan Skema Database & Storage Supabase

1. Buka proyek Supabase Anda → **SQL Editor**.
2. Jalankan seluruh isi berkas [`supabase/migrations/0001_initial_schema.sql`](./supabase/migrations/0001_initial_schema.sql).
3. Skema ini membuat seluruh tabel aplikasi, kebijakan *Row Level Security* (RLS), indeks, serta bucket Storage untuk dokumen PDF kontrak, *Change Order*, dan *Invoice*.

### 4. Jalankan Aplikasi & Provision Akun Demo

```bash
npm run dev
```

Buka `http://localhost:3000`. Akun demo tidak perlu dibuat manual: saat tombol **Coba Akun Demo Instan** (atau **Masuk Instan dengan Akun Demo** di `/login`) pertama kali ditekan, endpoint `POST /api/demo/login` otomatis membuat/menyelaraskan akun demo dari `DEMO_ACCOUNT_EMAIL` & `DEMO_ACCOUNT_PASSWORD`, menandai `is_demo_account = true`, lalu mengisi 3 proyek sintetis awal.

### 5. Verifikasi Kualitas & Evaluasi Agen

```bash
# Pemeriksaan tipe, lint, dan build produksi
npx tsc --noEmit
npm run lint
npm run build

# Evaluasi otomatis 20 skenario Scope-Creep Audit Agent (saat server berjalan di lokal)
node scripts/eval-scope-audit.ts

# Opsional: arahkan evaluasi ke host/port lain
EVAL_BASE_URL=http://127.0.0.1:3000 node scripts/eval-scope-audit.ts
```

### 6. Deployment ke Vercel

- Konfigurasi fungsi serverless telah disediakan di [`vercel.json`](./vercel.json) dengan `maxDuration: 60` untuk rute AI, parsing PDF, persetujuan HITL, dan generator dokumen PDF (`src/app/api/agent/**/*.ts`, `src/app/api/contracts/parse/route.ts`, `src/app/api/approvals/**/route.ts`, dan `src/app/api/documents/**/route.ts`).
- Karena Next.js 16 mengaktifkan `cacheComponents: true` pada [`next.config.ts`](./next.config.ts), aplikasi berjalan dengan runtime Node.js bawaan tanpa deklarasi `export const runtime = "nodejs"` pada rute API.
- Atur seluruh environment variable dari `.env.example` di Vercel Project Settings, sesuaikan `NEXT_PUBLIC_APP_URL` ke domain final Anda, lalu daftarkan URL *Payment Notification Webhook* di dashboard Midtrans Sandbox ke:
  `https://<custom-domain-atau-vercel-url>/api/webhooks/midtrans`

---

## 7. Usage Example

Alur demonstrasi *end-to-end* 6 langkah nyata di Pacta:

1. **1-Click Demo Login:** Buka halaman utama (`/`) lalu klik **Coba Akun Demo Instan** (atau buka `/login` dan klik **Masuk Instan dengan Akun Demo (Untuk Pengujian & Juri)**). Anda langsung masuk ke `/dashboard` dengan 3 proyek sintetis siap uji.
2. **Tinjau Kontrak SOW & *Baseline*:** Buka menu **Proyek & Kontrak** → pilih **Redesign Website Kopi Nusantara** (kuota revisi `2/2` sudah habis, tarif lembur Rp350.000/jam). Anda juga dapat menguji unggah kontrak PDF/teks SOW baru melalui alur **Proyek Baru** dan mengunci *baseline* setelah verifikasi klausul.
3. **Audit *Scope Creep* + *Live Tool-Calling Trace*:** Tempel pesan permintaan tambahan klien (misalnya penambahan halaman pembayaran atau integrasi fitur di luar SOW) dan jalankan **Agen Audit Scope Creep**. Pantau **Live Tool-Calling Trace** secara langsung saat agen memuat baseline kontrak, memeriksa sisa kuota revisi, menghitung estimasi biaya deterministik, memverifikasi kutipan pasal verbatim, lalu berhenti pada status `PAUSED_FOR_HUMAN`.
4. **HITL Review & *Tone Switcher*:** Buka menu **Persetujuan HITL**, periksa rincian kutipan pasal dan kalkulasi Rupiah, sesuaikan parameter (jam kerja, diskon, atau tenggat baru), lalu beralih antar 3 nada bahasa (**Hangat**, **Profesional**, **Tegas**). Klik **Approve & Execute** untuk mengeksekusi, **Reject with Feedback** untuk revisi draf, atau **Dismiss** untuk membatalkan.
5. **PDF, Midtrans Sandbox, Resend & *Client Portal*:** Setelah disetujui, *execution engine* menerbitkan dokumen PDF *Change Order* & *Invoice*, tautan pembayaran **Midtrans Sandbox**, email via **Resend**, serta tautan publik **Client Portal** (`/portal/[token]`) yang dapat dibuka klien tanpa login untuk menyetujui *Change Order* dan melakukan simulasi pelunasan Sandbox.
6. ***Overdue Cashflow Recovery*, *Audit Trail* & *Reset Sandbox*:** Jalankan pemindaian tagihan jatuh tempo pada proyek **Aplikasi Mobile Katalog Batik Kreasi** (invoice `UNPAID` H+9 senilai Rp4.500.000) yang juga melewati gerbang HITL, tinjau metrik Rupiah terselamatkan di **Dashboard** dan log *append-only* di **Audit Trail**, lalu tekan **Reset Data Sandbox** kapan saja untuk mengembalikan seluruh data demo ke kondisi awal.

---

## 8. Demo Credentials

- **Metode Utama (Direkomendasikan):** Gunakan tombol **1-Click Demo Login** tanpa perlu registrasi manual:
  - Halaman utama (`/`): klik **`Coba Akun Demo Instan`**
  - Halaman masuk (`/login`): klik **`Masuk Instan dengan Akun Demo`**
- **Keamanan Kredensial:** Repositori ini **tidak** mencantumkan kata sandi produksi maupun API key. Email dan kata sandi akun demo disimpan sebagai *environment variables* server (`DEMO_ACCOUNT_EMAIL` dan `DEMO_ACCOUNT_PASSWORD`) dan dikelola penuh oleh rute `POST /api/demo/login`.
- **Isi 3 Proyek Sintetis Awal:**
  1. **Redesign Website Kopi Nusantara** — kuota revisi `2/2` habis, tarif lembur Rp350.000/jam (siap uji audit *scope creep*).
  2. **Aplikasi Mobile Katalog Batik Kreasi** — invoice `UNPAID` jatuh tempo H+9 senilai Rp4.500.000 (siap uji pemulihan arus kas *overdue*).
  3. **Branding & Pitch Deck Studio Arsitek Lokal** — *Change Order* disetujui & invoice lunas Rp2.500.000 (referensi dampak pendapatan terselamatkan).
- **Reset Data Sandbox:** Klik tombol **`Reset Data Sandbox`** pada banner **Mode Demo Sandbox** di bagian atas ruang kerja (bersampingan dengan indikator **Mode Sandbox** di sidebar) untuk menghapus seluruh perubahan pengujian dan mengisi ulang tepat 3 proyek sintetis awal.

---

## 9. License & Acknowledgments

- **Lisensi:** Proyek ini dirilis di bawah lisensi **MIT**.
- **Data Sintetis & Mode Sandbox:** Seluruh nama proyek, nama klien, alamat email sampel, dokumen kontrak, klausul, dan transaksi dalam aplikasi serta demonstrasi ini **100% data sintetis/*dummy*** dan dijalankan menggunakan **Midtrans Sandbox** (tidak ada uang nyata maupun data pribadi pengguna sebenarnya yang diproses).
- **Atribusi Library & Layanan:** Dibangun menggunakan ekosistem *open-source* **Next.js**, **React**, **TypeScript**, **Tailwind CSS**, **shadcn/ui**, **Radix UI**, **Lucide Icons**, **Recharts**, **Sonner**, **Zod**, **Vercel AI SDK**, **Google Gemini (`@ai-sdk/google`)**, **Supabase (`@supabase/supabase-js`, `@supabase/ssr`)**, **unpdf**, **`@react-pdf/renderer`**, **Resend**, dan **Midtrans Sandbox**.
- **Deklarasi Penggunaan Alat Bantu AI:** Sesuai ketentuan **Tech League 2026 (GDGoC IPB University)**, pengembangan proyek Pacta memanfaatkan alat bantu AI untuk perencanaan arsitektur, penyusunan dokumentasi, bantuan penulisan kode, *refactoring*, dan *debugging*. Seluruh kode sumber, alur logika agen AI, keamanan lingkungan, serta hasil akhir telah ditinjau, diuji, dan dipertanggungjawabkan penuh oleh tim pengembang.

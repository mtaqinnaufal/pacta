# Pacta

**AI Agent Penjaga Scope Kontrak & Arus Kas Freelancer Digital Indonesia**

Pacta adalah aplikasi web *agentic* yang mengubah dokumen kontrak kerja (PDF/SOW) pasif menjadi aturan aktif untuk mendeteksi *scope creep*, menghitung estimasi biaya tambahan secara deterministik, menyusun draf negosiasi diplomatis (3 pilihan nada bahasa), dan mengeksekusi *Change Order*, *Invoice*, tautan bayar **Midtrans Sandbox**, **Client Portal**, serta email resmi via **Resend** setelah mendapat persetujuan manusia (*Human-in-the-Loop*).

> **Status Repositori:** Inisialisasi awal — pengembangan MVP sedang berlangsung menuju tahap *Tech League 2026 (Software Development, GDGoC IPB University)*.

---

## Key Features

1. **Contract & SOW Vault + Structured Clause Parser (F1)**
   Mengunggah kontrak PDF (maks. 5 MB) atau menempel teks SOW, mengekstrak *deliverable*, batasan eksklusi, kuota revisi, tarif lembur, dan termin pembayaran secara terstruktur menggunakan Google Gemini + skema Zod, lengkap dengan layar verifikasi sebelum mengunci *baseline*.
2. **Scope-Creep Audit & Task Decomposition Agent (F2)**
   Menerima permintaan klien (tempel teks chat/email atau dari *Client Portal*), memecah penyelidikan multi-langkah, memanggil *tools* database dan kalkulator biaya secara deterministik, menampilkan **Live Tool-Calling Trace**, dan memverifikasi kutipan pasal verbatim.
3. **Human-in-the-Loop (HITL) Approval & Tone Negotiation Center (F3)**
   Menahan seluruh aksi berisiko tinggi pada status `PAUSED_FOR_HUMAN`. Pengguna dapat menyunting parameter bisnis secara *real-time*, beralih antar 3 nada bahasa Indonesia (**Hangat**, **Profesional**, **Tegas**), lalu memilih **Approve & Execute**, **Reject with Feedback**, atau **Dismiss**.
4. **Change Order, Invoice & Client Portal Execution Engine (F4)**
   Mengeksekusi empat aksi nyata pasca-persetujuan: menyimpan *Change Order* & *Invoice*, merender PDF resmi (`@react-pdf/renderer`) ke Supabase Storage, membuat tautan pembayaran **Midtrans Sandbox** (QRIS/VA), mengirim email via **Resend**, serta menerbitkan **Client Portal** publik tanpa login (`/portal/[token]`).
5. **Overdue Cashflow Recovery, Audit Trail & 1-Click Demo Sandbox (F5)**
   Memindai *invoice* melewati jatuh tempo (eskalasi H+1 ramah, H+7 profesional, H+14 tegas) lewat gerbang HITL, menyajikan dashboard dampak Rupiah terselamatkan (**Recharts**), *audit trail* *append-only*, serta akun demo 1-klik dan tombol **Reset Data Sandbox**.

### Kepatuhan 4 Kriteria Agen AI
- **Beyond Text Generation:** Memicu perubahan database, pembuatan PDF, tautan pembayaran eksternal, dan pengiriman email nyata.
- **Tool Calling / Action Execution:** Memanggil *tools* terprogram (`query_project_contract_baseline`, `get_revision_and_change_history`, `calculate_change_order_quote`, `pause_for_human_approval`, `query_overdue_invoices`, dll.).
- **Reasoning & Task Decomposition:** Memecah permintaan klien majemuk menjadi sub-tugas terstruktur dengan jejak eksekusi *real-time*.
- **Human-in-the-Loop:** State machine persisten di PostgreSQL yang menjeda seluruh aksi eksternal berisiko tinggi sampai disetujui manusia.

---

## Tech Stack

| Lapisan | Teknologi |
| :--- | :--- |
| Framework Web & API | Next.js (App Router), TypeScript |
| UI & Visualisasi | Tailwind CSS, shadcn/ui, Lucide Icons, Recharts |
| AI & Agent Orchestration | Google Gemini API, Vercel AI SDK (`ai`), Zod |
| Database, Auth & Storage | Supabase (PostgreSQL + RLS, Auth, Storage) |
| Generator PDF | `@react-pdf/renderer` |
| Pembayaran (Sandbox) | Midtrans Sandbox API (Snap / Payment Link) |
| Email Transaksional | Resend API |
| Deployment | Vercel + Supabase Cloud |

---

## System Prerequisites

- **Node.js** `>= 20.x` dan **npm** `>= 10.x`
- Akun **Supabase** (project PostgreSQL, Auth & Storage aktif)
- **Google Gemini API Key** (Google AI Studio)
- Akun **Midtrans Sandbox** (*Server Key* & *Client Key*, mode Sandbox)
- Akun **Resend** (API Key untuk pengiriman email transaksional)
- Akun **Vercel** (opsional untuk deployment produksi)

---

## Environment Variables

Salin `.env.example` menjadi `.env.local` dan lengkapi nilainya:

| Variabel | Keterangan |
| :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL proyek Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable/anon key Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | *Service role key* Supabase (khusus server) |
| `GOOGLE_GENERATIVE_AI_API_KEY` | API key Google Gemini |
| `MIDTRANS_IS_PRODUCTION` | Wajib `false` selama MVP & kompetisi |
| `MIDTRANS_SERVER_KEY` | *Server Key* Midtrans Sandbox (khusus server) |
| `MIDTRANS_CLIENT_KEY` | *Client Key* Midtrans Sandbox |
| `MIDTRANS_SIGNATURE_KEY` | *Signature Secret Key* Midtrans Sandbox (khusus server, verifikasi webhook; terpisah dari Server Key) |
| `RESEND_API_KEY` | API key Resend (khusus server) |
| `RESEND_FROM_EMAIL` | Alamat pengirim email terverifikasi / `onboarding@resend.dev` |
| `DEMO_EMAIL_OVERRIDE` | Opsional (khusus server): alihkan semua email demo ke alamat ini jika domain Resend belum terverifikasi |
| `NEXT_PUBLIC_APP_URL` | URL dasar aplikasi (`http://localhost:3000` atau URL Vercel) |
| `DEMO_ACCOUNT_EMAIL` | Email akun demo sintetis |
| `DEMO_ACCOUNT_PASSWORD` | Password akun demo sintetis (khusus server) |

---

## Getting Started

```bash
# 1. Clone repositori
git clone https://github.com/mtaqinnaufal/pacta.git
cd pacta

# 2. Salin template environment variables
cp .env.example .env.local

# 3. Install dependensi (tersedia setelah setup aplikasi Next.js)
npm install

# 4. Terapkan skema database SQL di Supabase (tersedia pada tahap setup database)
# Jalankan isi supabase/migrations/0001_initial_schema.sql via Supabase SQL Editor

# 5. Jalankan server pengembangan
npm run dev
```

*(Instruksi instalasi, skema migrasi, dan tautan live deployment akan diperbarui setelah aplikasi selesai dibangun.)*

---

## Usage Example

Alur demonstrasi *end-to-end* Pacta:
1. Buka aplikasi dan klik **Masuk Instan dengan Akun Demo** (terisi 3 proyek sintetis).
2. Pilih proyek **Redesign Website Kopi Nusantara** (kuota revisi `2/2` habis), tempel permintaan tambahan dari klien, lalu jalankan **Agen Audit Scope Creep**.
3. Pantau **Live Tool-Calling Trace** hingga agen berhenti di status `PAUSED_FOR_HUMAN`.
4. Buka **HITL Approval Center**, tinjau kutipan pasal kontrak, sesuaikan biaya/diskon dan pilih nada bahasa (**Hangat** / **Profesional** / **Tegas**), lalu klik **Approve & Execute**.
5. Unduh PDF *Change Order* & *Invoice*, buka tautan **Client Portal** publik tanpa login, setujui perubahan, dan simulasi pembayaran via **Midtrans Sandbox**.

---

## Demo Credentials

- **Metode Utama (Direkomendasikan):** Gunakan tombol **Masuk Instan dengan Akun Demo** pada halaman `/login` tanpa perlu registrasi manual.
- **Email Demo:** `demo@pacta.id` *(akan diaktifkan & terhubung ke data sandbox sintetis pada tahap implementasi Auth & Seeder).*
- **Reset Data:** Pengguna akun demo dapat menekan **Reset Data Sandbox** kapan saja untuk mengembalikan 3 proyek sintetis ke kondisi awal.

---

## License & Acknowledgments

- **Lisensi:** MIT License *(akan ditambahkan berkas `LICENSE` saat finalisasi rilis)*.
- **Data & Privasi:** Seluruh data proyek, kontrak, klien, dan transaksi dalam MVP serta demonstrasi menggunakan **data sintetis/dummy** dan **Midtrans Sandbox** (tanpa uang asli).
- **Kredit Library:** Dibangun dengan *open-source ecosystem* Next.js, Tailwind CSS, shadcn/ui, Supabase, Vercel AI SDK, Google Gemini, `@react-pdf/renderer`, Recharts, Lucide Icons, Midtrans Sandbox, dan Resend.
- **Deklarasi Penggunaan Alat AI:** Pengembangan proyek ini memanfaatkan alat bantu AI untuk perencanaan, dokumentasi, penulisan kode pendukung, dan *debugging* dengan peninjauan penuh oleh tim pengembang sesuai ketentuan *Tech League 2026*.

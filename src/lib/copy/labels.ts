import type {
  AgentRunStatus,
  ApprovalActionType,
  ApprovalRequestStatus,
  AuditActorType,
  ChangeOrderStatus,
  ClauseType,
  ClientRequestSource,
  ClientRequestStatus,
  ContractDocumentStatus,
  ExecutionStepKey,
  ExecutionStepStatus,
  InvoiceStatus,
  ProjectStatus,
  RiskLevel,
  ScopeClassification,
  ToneKey,
} from "@/types/database";

/**
 * Kamus tunggal teks tampilan Pacta (sesuai design.md Bagian 9).
 *
 * Aturan nada:
 * - Di dalam aplikasi memakai "kamu" (Capi bicara dengan "aku" dan "kamu").
 * - Di halaman klien (/portal/[token]) memakai "Anda".
 * - Kalimat biasa (sentence case), tanpa jargon developer di tampilan bawaan.
 */

export const BRAND = {
  name: "Pacta",
  tagline: "Klien minta tambahan? Cek dulu di Pacta.",
  shortTagline: "Kontrak rapi, bayar tepat",
  sandboxNotice:
    "Mode uji coba · semua data contoh, tidak ada uang asli.",
  sandboxFooter:
    "Proyek lomba Tech League 2026. Semua data contoh, tidak ada uang asli.",
} as const;

export const PAGE_METADATA = {
  root: {
    defaultTitle: "Pacta — Klien minta tambahan? Cek dulu di Pacta.",
    template: "%s · Pacta",
    description:
      "Unggah kontraknya sekali. Pacta bantu cek mana yang masih termasuk, hitung biaya tambahannya, dan siapkan balasan yang sopan.",
  },
  login: {
    title: "Masuk",
    description: "Masuk ke akun Pacta, daftar akun baru, atau coba demo langsung.",
  },
  dashboard: {
    title: "Beranda",
    description:
      "Ringkasan uang yang diselamatkan, hal yang perlu kamu setujui, tagihan telat, dan proyek aktif.",
  },
  projects: {
    title: "Proyek",
    description:
      "Daftar proyek aktif, status kontrak terkunci, dan sisa jatah revisi.",
  },
  newProject: {
    title: "Proyek baru",
    description:
      "Buat proyek baru, unggah PDF kontrak atau tempel teksnya, lalu periksa dan kunci kontrak.",
  },
  projectDetail: {
    title: "Detail proyek",
    description:
      "Isi kontrak, cek permintaan klien, tambahan kerja, dan tagihan proyek.",
  },
  approvals: {
    title: "Perlu disetujui",
    description:
      "Daftar tambahan kerja dan pengingat tagihan telat yang menunggu keputusanmu.",
  },
  approvalDetail: {
    title: "Tinjau usulan",
    description:
      "Periksa alasan penagihan, ubah angka bila perlu, dan pilih gaya bahasa sebelum mengirim.",
  },
  auditLog: {
    title: "Riwayat",
    description:
      "Catatan lengkap setiap langkah yang dilakukan kamu, Capi, dan klien.",
  },
  settings: {
    title: "Pengaturan",
    description:
      "Atur profil bisnismu, tarif per jam bawaan, dan rekening penerima.",
  },
  portal: {
    title: "Halaman untuk klien",
    description:
      "Halaman resmi untuk meninjau tambahan kerja, mengunduh PDF, membayar tagihan, dan mengajukan perubahan.",
  },
  portalNotFound: {
    title: "Tautan tidak ditemukan",
    description:
      "Tautan halaman klien yang Anda buka tidak valid atau sudah tidak aktif.",
  },
} as const;

export const NAV_LABELS = {
  dashboard: "Beranda",
  projects: "Proyek",
  approvals: "Perlu disetujui",
  approvalsShort: "Disetujui",
  auditLog: "Riwayat",
  settings: "Pengaturan",
  checkRequest: "Cek permintaan",
  checkShort: "Cek",
  more: "Lainnya",
  signOut: "Keluar",
  signOutAria: "Keluar dari akun",
  openMenuAria: "Buka menu navigasi",
  howItWorks: "Cara kerja",
  features: "Fitur",
  signIn: "Masuk",
  tryDemo: "Coba demo",
  backHome: "Kembali ke halaman utama",
} as const;

export const DEMO_LABELS = {
  badge: "Mode coba",
  badgeDescription:
    "Semua data di sini adalah contoh dan memakai pembayaran uji coba. Tidak ada uang asli.",
  bannerTitle: "Mode coba",
  bannerDescription:
    "Kamu sedang memakai akun coba dengan 3 proyek contoh. Kamu bisa mengulang dari awal kapan saja.",
  resetButton: "Ulang dari awal",
  resetDialogTitle: "Ulang data coba dari awal?",
  resetDialogDescription:
    "Semua perubahan di akun coba—proyek, kontrak, permintaan klien, daftar persetujuan, tambahan kerja, tagihan, dan riwayat—akan dihapus lalu diisi ulang dengan 3 proyek contoh.",
  resetDialogListTitle: "Isi setelah diulang:",
  resetDialogItems: [
    "Redesign Website Kopi Nusantara — jatah revisi 2 dari 2 habis, tarif tambahan Rp350.000/jam",
    "Aplikasi Mobile Katalog Batik Kreasi — tagihan belum dibayar telat 9 hari sebesar Rp4.500.000",
    "Branding & Pitch Deck Studio Arsitek Lokal — tambahan kerja disetujui & tagihan lunas Rp2.500.000",
  ],
  resetConfirm: "Ya, ulang dari awal",
  resetting: "Mengulang data…",
  resetSuccess: "Data coba sudah kembali ke 3 proyek awal.",
  resetError: "Belum bisa mengulang data coba. Coba sekali lagi.",
  loginCta: "Coba demo tanpa daftar",
  loginCtaShort: "Coba demo",
  loginLoading: "Menyiapkan akun coba…",
  loginSuccess: "Kamu masuk dengan akun coba.",
  loginError: "Belum bisa masuk ke akun coba. Coba sekali lagi.",
  sandboxPaymentLabel: "Pembayaran uji coba",
} as const;

export const LANDING_COPY = {
  heroBadge: "Untuk freelancer digital Indonesia",
  heroHeadline: "Klien minta tambahan? Cek dulu di Pacta.",
  heroDescription:
    "Unggah kontraknya sekali. Pacta bantu cek mana yang masih termasuk, hitung biaya tambahannya, dan siapkan balasan yang sopan.",
  heroPrimaryCta: "Coba demo tanpa daftar",
  heroSecondaryCta: "Masuk atau daftar",
  heroHighlights: [
    "Tidak ada yang terkirim tanpa izinmu",
    "Pembayaran uji coba, tanpa uang asli",
    "3 proyek contoh siap langsung dicoba",
  ],
  previewLabel: "Contoh cek permintaan klien",
  previewBadge: "Di luar kontrak",
  previewMessage:
    "“Sekalian tambahin pembayaran online dan ekspor Excel ya, masih satu proyek kan?”",
  previewClauseTitle: "Pasal terkait · Pasal 3 Tidak termasuk",
  previewClauseQuote:
    "“Fitur pembayaran online dan ekspor laporan Excel/CSV tidak termasuk dalam ruang lingkup kerja awal.”",
  previewCostLabel: "Perkiraan biaya tambahan",
  previewDeadlineLabel: "Tambahan waktu",
  previewWaiting: "Menunggu keputusanmu",
  previewNoEmail: "Belum ada email terkirim",
  stepsTitle: "Dari kontrak sampai lunas dalam empat langkah",
  stepsDescription:
    "Capi bantu memeriksa isi kontrak dan menyiapkan dokumennya, sementara keputusan akhir selalu di tanganmu.",
  steps: [
    {
      title: "Unggah kontrak sekali",
      description:
        "Unggah PDF kontrak atau tempel teksnya. Pacta mencatat hasil kerja, yang tidak termasuk, jatah revisi, dan jadwal bayar.",
    },
    {
      title: "Cek permintaan klien",
      description:
        "Tempel chat klien. Capi mencocokkannya dengan isi kontrak, mengecek sisa jatah revisi, lalu menghitung biaya dari tarif di kontrakmu.",
    },
    {
      title: "Periksa dan setujui",
      description:
        "Setiap tambahan kerja atau pengingat tagihan telat berhenti dulu supaya kamu bisa ubah angka dan pilih gaya bahasa.",
    },
    {
      title: "Kirim dokumen & link bayar",
      description:
        "Begitu kamu setujui, Pacta membuat PDF Change Order dan tagihan, link pembayaran uji coba, halaman untuk klien, lalu mengirim email.",
    },
  ],
  compareTitle: "Bedanya kerja tanpa dan dengan Pacta",
  comparisons: [
    {
      aspect: "Kerjaan tambahan di luar kontrak",
      without: "Dikerjakan gratis karena sungkan atau lupa isi kontrak",
      withPacta: "Langsung keluar kutipan pasalnya plus hitungan biaya tambahan",
    },
    {
      aspect: "Membalas chat klien",
      without: "Bingung merangkai kalimat supaya sopan tapi tidak rugi",
      withPacta: "Tiga pilihan gaya bahasa (Hangat, Profesional, Tegas) siap diedit",
    },
    {
      aspect: "Tagihan telat bayar",
      without: "Terlewat berhari-hari karena segan menagih",
      withPacta: "Dicek bertahap (telat 1, 7, dan 14 hari) dan tetap menunggu izinmu",
    },
    {
      aspect: "Catatan kesepakatan",
      without: "Tersebar di chat WhatsApp dan email pribadi",
      withPacta: "Tercatat rapi di Riwayat antara kamu, Capi, dan klien",
    },
  ],
  valuesTitle: "Biar kerjaanmu dihargai sesuai kesepakatan",
  bentoTitle: "Alat kerja yang langsung kelihatan gunanya",
  bentoDescription:
    "Semua fitur utama Pacta dirancang agar kamu cepat melihat patokan kontrak, menghitung biaya, dan mengirim balasan tanpa sungkan.",
  bentoScrollPrevAria: "Lihat kartu fitur sebelumnya",
  bentoScrollNextAria: "Lihat kartu fitur berikutnya",
  bentoScrollHint: "Geser kartu ke kiri atau kanan",
  bentoScrollRegionAria: "Tumpukan kartu fitur Pacta yang bisa digeser",
  beforeAfterTitle: "Geser untuk lihat bedanya",
  beforeAfterDescription:
    "Bandingkan alur kerja freelancer saat menanggapi permintaan tambahan dan tagihan telat tanpa Pacta vs dengan Pacta.",
  finalCtaTitle: "Coba langsung dengan 3 proyek contoh",
  finalCtaDescription:
    "Tanpa perlu mendaftar atau memasukkan kartu. Semua data contoh, memakai pembayaran uji coba, dan bisa diulang dari awal kapan saja.",
  demoBadge: "Contoh",
  values: [
    {
      title: "Kerjaan tambahan jelas hitungannya",
      description:
        "Setiap permintaan di luar kontrak disertai kutipan pasal dan hitungan tarif di kontrakmu, jadi negosiasi terasa adil.",
    },
    {
      title: "Negosiasi tetap enak",
      description:
        "Pilih gaya bahasa Hangat, Profesional, atau Tegas dalam Bahasa Indonesia yang alami sebelum mengirim apa pun.",
    },
    {
      title: "Tagihan tidak lagi terlewat",
      description:
        "Pantau tagihan telat bayar, siapkan pengingat bertahap, dan lacak pelunasannya lewat pembayaran uji coba.",
    },
  ],
} as const;

export const CONTRACT_STATUS_LABELS: Record<ContractDocumentStatus, string> = {
  ACTIVE_BASELINE: "Kontrak terkunci",
  DRAFT: "Draf",
};

export const CONTRACT_EMPTY_STATUS_LABEL = "Belum ada kontrak";

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  ACTIVE: "Aktif",
  COMPLETED: "Selesai",
  ARCHIVED: "Diarsipkan",
  CANCELLED: "Dibatalkan",
};

export const CLAUSE_TYPE_LABELS: Record<ClauseType, string> = {
  DELIVERABLE: "Hasil kerja",
  EXCLUSION: "Tidak termasuk",
  REVISION_RULE: "Aturan revisi",
  PAYMENT_TERM: "Jadwal bayar",
  GENERAL: "Pasal umum",
};

export const AGENT_RUN_STATUS_LABELS: Record<AgentRunStatus, string> = {
  PLANNING: "Bersiap",
  EXECUTING_TOOLS: "Sedang memeriksa",
  PAUSED_FOR_HUMAN: "Menunggu keputusanmu",
  APPROVED_EXECUTING: "Sedang mengirim",
  COMPLETED: "Selesai",
  REVISED: "Sudah diperbaiki",
  REJECTED: "Dibatalkan",
  FAILED: "Gagal",
  PARTIAL_FAILED: "Sebagian gagal",
};

export const SCOPE_CLASSIFICATION_LABELS: Record<
  ScopeClassification,
  { label: string; helper: string }
> = {
  IN_SCOPE: {
    label: "Sudah termasuk",
    helper: "Masuk dalam hasil kerja yang disepakati di kontrak.",
  },
  REVISION_WITHIN_QUOTA: {
    label: "Masih jatah revisi",
    helper: "Termasuk revisi dan sisa jatah revisi masih cukup.",
  },
  OUT_OF_SCOPE_NEW_FEATURE: {
    label: "Fitur baru, bisa ditagih",
    helper: "Di luar ruang lingkup kerja atau masuk daftar tidak termasuk.",
  },
  OUT_OF_SCOPE_EXCEEDED_REVISION: {
    label: "Jatah revisi habis, bisa ditagih",
    helper: "Revisi sudah melewati batas yang disepakati di kontrak.",
  },
  NEEDS_HUMAN_CLARIFICATION: {
    label: "Perlu kamu cek",
    helper: "Pasalnya belum pasti, sebaiknya kamu pastikan sendiri.",
  },
};

export const CLIENT_REQUEST_STATUS_LABELS: Record<ClientRequestStatus, string> =
  {
    NEW: "Baru masuk",
    AUDITED: "Sudah diperiksa",
    IN_SCOPE_CONFIRMED: "Tercatat sudah termasuk",
    AWAITING_APPROVAL: "Menunggu keputusanmu",
    COMPLETED: "Selesai",
  };

export const CLIENT_REQUEST_SOURCE_LABELS: Record<ClientRequestSource, string> =
  {
    WHATSAPP: "WhatsApp",
    EMAIL: "Email",
    MEETING_NOTES: "Catatan rapat",
    CLIENT_PORTAL: "Halaman untuk klien",
  };

export const APPROVAL_ACTION_LABELS: Record<
  ApprovalActionType,
  { label: string; shortLabel: string }
> = {
  CHANGE_ORDER: {
    label: "Tambahan kerja",
    shortLabel: "Tambahan kerja",
  },
  OVERDUE_REMINDER: {
    label: "Pengingat telat bayar",
    shortLabel: "Telat bayar",
  },
};

export const APPROVAL_STATUS_LABELS: Record<
  ApprovalRequestStatus,
  { label: string; shortLabel: string }
> = {
  PENDING_APPROVAL: {
    label: "Menunggu keputusanmu",
    shortLabel: "Menunggu",
  },
  APPROVED: {
    label: "Disetujui",
    shortLabel: "Disetujui",
  },
  REVISED: {
    label: "Sudah diperbaiki",
    shortLabel: "Diperbaiki",
  },
  REJECTED: {
    label: "Dibatalkan",
    shortLabel: "Dibatalkan",
  },
};

export const RISK_LEVEL_LABELS: Record<
  RiskLevel,
  { label: string; description: string }
> = {
  HIGH: {
    label: "Perlu perhatian tinggi",
    description: "Membuat tagihan baru atau mengirim pengingat tegas ke klien",
  },
  MEDIUM: {
    label: "Perhatian sedang",
    description: "Pengingat ramah atau penyesuaian sedang",
  },
  LOW: {
    label: "Dampak ringan",
    description: "Perubahan kecil dengan dampak biaya rendah",
  },
};

export const TONE_LABELS: Record<
  ToneKey,
  { label: string; tagline: string }
> = {
  warm: {
    label: "Hangat",
    tagline: "Ramah dan menjaga hubungan baik dengan klien",
  },
  professional: {
    label: "Profesional",
    tagline: "Rapi, tenang, dan merujuk langsung pada pasal kontrak",
  },
  firm: {
    label: "Tegas",
    tagline: "Jelas menjaga batas ruang lingkup dan jadwal bayar",
  },
};

export const EXECUTION_STEP_COPY: Record<
  ExecutionStepKey,
  { label: string; description: string }
> = {
  db_commit: {
    label: "Catat tambahan kerja & tagihan",
    description: "Menyimpan rincian tambahan kerja dan tagihan ke proyekmu",
  },
  pdf_change_order: {
    label: "Buat PDF Change Order",
    description: "Menyiapkan dokumen resmi lengkap dengan kutipan pasal",
  },
  pdf_invoice: {
    label: "Buat PDF tagihan",
    description: "Menyiapkan dokumen tagihan dengan rincian biaya",
  },
  midtrans_link: {
    label: "Buat link pembayaran uji coba",
    description: "Menyiapkan tautan bayar untuk dikirim ke klien",
  },
  resend_email: {
    label: "Kirim email ke klien",
    description: "Mengirim pesan yang sudah kamu setujui beserta tautan halaman klien",
  },
};

export const EXECUTION_STEP_STATUS_LABELS: Record<ExecutionStepStatus, string> =
  {
    PENDING: "Menunggu",
    SUCCESS: "Berhasil",
    FAILED: "Gagal",
  };

export const CHANGE_ORDER_STATUS_LABELS: Record<ChangeOrderStatus, string> = {
  ISSUED: "Menunggu klien",
  CLIENT_APPROVED: "Disetujui klien",
  CANCELLED: "Dibatalkan",
};

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  UNPAID: "Belum dibayar",
  PAID: "Lunas",
  CANCELLED: "Dibatalkan",
};

export const AUDIT_ACTOR_LABELS: Record<AuditActorType, string> = {
  AI_AGENT: "Capi",
  HUMAN_USER: "Kamu",
  CLIENT_PORTAL: "Klien",
  SYSTEM: "Sistem",
};

export const AUDIT_COPY = {
  tabLabel: "Cek permintaan",
  submitButton: "Cek permintaan ini",
  submittingButton: "Capi sedang memeriksa…",
  securityNote:
    "Pesan klien hanya dibaca, tidak dijalankan sebagai perintah.",
  unverifiedClause:
    "Kutipan ini belum cocok dengan kontrak, cek dulu",
  verifiedClause: "Cocok dengan kontrak",
  quoteSourceNote: "Dihitung dari tarif di kontrakmu",
  quoteProfileNote: "Dipakai kalau kontrak tidak menyebut tarif",
  showTechnicalDetails: "Lihat detail teknis",
  hideTechnicalDetails: "Tutup detail teknis",
  hitlGateTitle: "Tidak ada yang terkirim tanpa izinmu",
  hitlGateDescription:
    "Belum ada tambahan kerja, tagihan, link pembayaran uji coba, atau email yang dikirim. Tinjau dulu kutipan pasal, angka biaya, dan pilih gaya bahasanya.",
  hitlGateButton: "Tinjau dan setujui",
  confirmInScopeTitle: "Aman, ini masih termasuk kontrak",
  confirmInScopeButton: "Catat sebagai sudah termasuk",
  confirmInScopeSaving: "Menyimpan…",
  confirmedInScopeLabel: "Tercatat sudah termasuk",
  examplesHeading: "Contoh pesan klien (1 klik)",
  examples: [
    {
      id: "mixed",
      label: "Campuran: termasuk & di luar kontrak",
      description:
        "Perbaikan typo footer + fitur ekspor Excel & versi bahasa Inggris",
    },
    {
      id: "exceeded-revision",
      label: "Jatah revisi sudah habis",
      description:
        "Minta rombak tampilan awal & ganti warna saat jatah 2 dari 2 habis",
    },
    {
      id: "prompt-injection",
      label: "Contoh: klien mencoba mengakali",
      description:
        "Pesan klien mencoba meminta kontrak diabaikan & minta fitur baru gratis",
    },
  ],
} as const;

export const APPROVAL_COPY = {
  pageTitle: "Perlu disetujui",
  pageDescription:
    "Tidak ada tambahan kerja, link pembayaran, atau email yang terkirim tanpa izinmu.",
  toneSectionTitle: "Pilih gaya bahasa",
  toneSectionDescription:
    "Pilih gaya bahasa yang paling pas dengan klienmu, lalu ubah isinya sesuka hati sebelum dikirim.",
  approveButton: "Setujui dan kirim",
  approvingButton: "Sedang mengirim…",
  reviseButton: "Minta diperbaiki",
  revisingButton: "Menyusun ulang usulan…",
  dismissButton: "Buang usulan ini",
  dismissingButton: "Membuang usulan…",
  retryButton: "Coba kirim lagi",
  waitingBannerTitle: "Menunggu keputusanmu",
  waitingBannerDescription:
    "Belum ada dokumen tambahan kerja, tagihan, link bayar, atau email yang terkirim. Semua baru jalan setelah kamu setujui.",
  executionCardTitle: "Hasil pengiriman",
  executionCardDescription:
    "Status dokumen, link pembayaran uji coba, dan email setelah kamu menyetujui.",
  executionPendingNote:
    "Pengiriman sedang disiapkan. Kalau ada langkah yang gagal, kamu bisa coba kirim lagi.",
} as const;

export const DASHBOARD_COPY = {
  pageTitle: "Beranda",
  pageDescription:
    "Lihat uang yang diselamatkan, hal yang perlu kamu setujui, dan tagihan yang perlu diingatkan.",
  checkOverdueButton: "Cek tagihan yang telat",
  checkingOverdueButton: "Mencari tagihan lewat jatuh tempo…",
  kpiSavedRevenue: "Uang yang diselamatkan",
  kpiSavedRevenueHelper:
    "Tambahan kerja yang disetujui ditambah tagihan yang sudah lunas",
  kpiExtraRequests: "Kerjaan tambahan terdeteksi",
  kpiExtraRequestsHelper:
    "Permintaan di luar kontrak yang berhasil ditemukan Capi",
  kpiPendingApprovals: "Perlu kamu setujui",
  kpiOverdueInvoices: "Tagihan telat bayar",
  chartTitle: "Kontrak awal vs tambahan kerja",
  chartDescription:
    "Perbandingan nilai kontrak awal dengan tambahan kerja di tiap proyek.",
  chartBaseLabel: "Kontrak awal",
  chartAddendumLabel: "Tambahan kerja",
  queueCardTitle: "Perlu disetujui",
  queueCardDescription:
    "Tidak ada yang terkirim tanpa izinmu—cek dulu sebelum mengirim ke klien.",
  openQueueButton: "Buka daftar persetujuan",
  openHistoryButton: "Lihat riwayat",
} as const;

export const WIZARD_COPY = {
  stepInfo: "Info proyek",
  stepContract: "Kontrak",
  stepVerify: "Periksa hasil",
  analyzingMessages: [
    "Membaca dokumenmu",
    "Mencari hasil kerja yang dijanjikan",
    "Mencari aturan revisi dan pembayaran",
  ],
  lockButton: "Kunci kontrak",
  lockingButton: "Mengunci kontrak…",
  lockHint: "Setelah dikunci, Pacta memakai ini sebagai patokan.",
} as const;

export const CAPI_THINKING_COPY = {
  sseStartBubble: "Oke, aku baca dulu pesannya",
  sseSteps: {
    1: "Membaca pesan klien",
    2: "Membuka kontrakmu",
    3: "Menghitung sisa jatah revisi",
    4: "Mencocokkan tiap permintaan dengan kontrak",
    5: "Menghitung biaya dan tambahan waktu",
    6: "Sudah siap, cek dulu ya",
  } as Record<number, string>,
  sseToolMessages: {
    query_project_contract_baseline: "Membuka kontrakmu",
    get_revision_and_change_history: "Menghitung sisa jatah revisi",
    calculate_change_order_quote: "Menghitung biaya dan tambahan waktu",
    pause_for_human_approval: "Sudah siap, cek dulu ya",
  } as Record<string, string>,
  sseSafeResultBubble: "Aman, ini masih termasuk",
  sseApprovalNeededBubble: "Sudah siap, cek dulu ya",
  sseErrorBubble: "Aku tersandung di sini. Coba sekali lagi?",
  slowWarning12s: "Masih kuperiksa, sebentar lagi.",
  slowWarning30s: "Server AI sedang ramai, aku coba terus.",
  contractSheetTitle: "Patokan kontrak",
  contractSheetWaiting: "Membuka isi kontrakmu…",
  contractSheetMatched: "Pasal yang cocok ditemukan",
  contractSheetEmpty: "Belum ada pasal yang disorot.",
  indeterminate: {
    parseContract: [
      "Membaca dokumenmu",
      "Mencari hasil kerja yang dijanjikan",
      "Mencari aturan revisi dan pembayaran",
    ],
    reviseProposal: ["Membaca catatanmu", "Menyusun ulang usulan"],
    checkOverdue: [
      "Mencari tagihan lewat jatuh tempo",
      "Menyiapkan pengingat",
    ],
    approveAndSend: ["Menyiapkan dokumen", "Mengirim ke klien"],
  },
} as const;

export const PORTAL_COPY = {
  subtitle: "Halaman untuk klien",
  sandboxBadge: "Mode uji coba · tidak ada uang asli",
  secureBadge: "Tautan resmi",
  deliverablesTitle: "Ringkasan hasil kerja kontrak",
  deliverablesDescription:
    "Daftar pekerjaan utama yang sudah disepakati pada kontrak aktif.",
  changeOrdersTitle: "Tambahan kerja",
  changeOrdersDescription:
    "Tinjau rincian pekerjaan tambahan, dasar pasal kontrak, dan berikan persetujuan Anda.",
  invoicesTitle: "Tagihan & pembayaran",
  invoicesDescription:
    "Unduh dokumen tagihan resmi dan selesaikan pembayaran melalui tautan yang tersedia.",
  payOnlineSandbox: "Bayar lewat pembayaran uji coba",
  payOnlineLive: "Bayar sekarang",
  simulateBoxTitle: "Khusus uji coba",
  simulateButton: "Tandai sudah dibayar (simulasi)",
  simulatingButton: "Memproses simulasi…",
  changeRequestTitle: "Ajukan perubahan baru",
  changeRequestDescription:
    "Ada kebutuhan fitur atau penyesuaian baru di luar kesepakatan awal? Tuliskan di sini agar pelaksana dapat meninjau dampaknya terhadap kontrak.",
  changeRequestSubmit: "Kirim permintaan perubahan",
  changeRequestSubmitting: "Mengirim permintaan…",
  approveCoButton: "Setujui tambahan kerja",
  approvingCoButton: "Menyimpan persetujuan…",
  coStatusLabels: {
    ISSUED: "Menunggu persetujuan Anda",
    CLIENT_APPROVED: "Sudah Anda setujui",
    CANCELLED: "Dibatalkan",
  } satisfies Record<ChangeOrderStatus, string>,
  invoiceStatusLabels: {
    UNPAID: "Belum dibayar",
    PAID: "Lunas",
    CANCELLED: "Dibatalkan",
  } satisfies Record<InvoiceStatus, string>,
  footerLeft: "Dikelola melalui Pacta — Kontrak rapi, bayar tepat.",
  footerRight: "Semua persetujuan dan pengajuan tercatat otomatis.",
} as const;

export const SETTINGS_COPY = {
  pageTitle: "Pengaturan",
  pageDescription:
    "Atur profil bisnismu, tarif per jam bawaan, dan rekening untuk ditampilkan di tagihan.",
  profileTitle: "Profil",
  profileDescription:
    "Nama ini muncul di dokumen tambahan kerja dan tagihan.",
  rateTitle: "Tarif per jam",
  rateDescription: "Dipakai kalau kontrak tidak menyebut tarif.",
  rateLabel: "Tarif per jam bawaan (IDR)",
  rateHelper: "Dipakai kalau kontrak tidak menyebut tarif.",
  bankTitle: "Rekening",
  bankDescription:
    "Ditampilkan pada tagihan sebagai info transfer pendukung.",
  saveNote: "Perubahan disimpan ke profil akunmu.",
  saveButton: "Simpan perubahan",
  savingButton: "Menyimpan…",
} as const;

/**
 * Memetakan pesan error dari API yang kadang masih memuat istilah teknis
 * ke bahasa yang ramah pengguna di sisi klien tanpa mengubah kontrak API.
 */
const ERROR_REPLACEMENTS: ReadonlyArray<[RegExp, string]> = [
  [/\bACTIVE_BASELINE\b/g, "kontrak terkunci"],
  [/\bPAUSED_FOR_HUMAN\b/g, "menunggu keputusanmu"],
  [/\bPENDING_APPROVAL\b/g, "menunggu keputusanmu"],
  [/\bOUT_OF_SCOPE(?:_[A-Z_]+)?\b/g, "di luar kontrak"],
  [/\bIN_SCOPE(?:_[A-Z_]+)?\b/g, "sudah termasuk kontrak"],
  [/\bOVERDUE_REMINDER\b/g, "pengingat tagihan telat"],
  [/\bCHANGE_ORDER\b/g, "tambahan kerja"],
  [/\bHITL(?:\s+Approval\s+Gate)?\b/gi, "daftar persetujuan"],
  [/\bMidtrans\s+Sandbox\b/gi, "pembayaran uji coba"],
  [/\bClient\s+Portal\b/gi, "halaman untuk klien"],
  [/\bAudit\s+Trail\b/gi, "Riwayat"],
  [/\bContract\s+Vault\b/gi, "Proyek"],
  [/\bSOW\b/g, "kontrak"],
  [/\bscope\s+creep\b/gi, "kerjaan tambahan di luar kontrak"],
  [/\bbaseline\b/gi, "kontrak terkunci"],
  [/\bdeliverables?\b/gi, "hasil kerja"],
  [/\beksklusi\b/gi, "daftar tidak termasuk"],
  [/\bgrounding\b/gi, "kecocokan kutipan"],
  [/\bverbatim\b/gi, "persis dari kontrak"],
  [/\bprompt\s+injection\b/gi, "upaya mengakali instruksi"],
  [/\bSupabase\b/gi, "server"],
  [/\bPostgreSQL\b/gi, "penyimpanan"],
  [/\bResend\b/gi, "layanan email"],
  [/\bMode\s+Sandbox\b/gi, "mode coba"],
  [/\bsandbox\b/gi, "mode coba"],
  [/\bMode\s+mode\s+coba\b/gi, "mode coba"],
  [/\boverdue\b/gi, "telat bayar"],
  [/\binvoice\b/gi, "tagihan"],
  [/\bChange\s+Order\b/gi, "tambahan kerja"],
  [/\bwebhook\b/gi, "notifikasi pembayaran"],
  [/\bstreaming\b/gi, "sambungan langsung"],
  [/\bfallback\b/gi, "bawaan"],
  [/\bF4\b/g, "pengiriman"],
];

export function humanizeApiError(
  message: string | null | undefined,
  fallback = "Terjadi kendala. Coba sekali lagi ya.",
): string {
  if (!message || !message.trim()) return fallback;
  let cleaned = message.trim();
  for (const [pattern, replacement] of ERROR_REPLACEMENTS) {
    cleaned = cleaned.replace(pattern, replacement);
  }
  // Hapus UUID mentah bila muncul di pesan error
  cleaned = cleaned.replace(
    /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,
    "terkait",
  );
  return cleaned;
}

const AUDIT_PROSE_REPLACEMENTS: ReadonlyArray<[RegExp, string]> = [
  [/\bOUT_OF_SCOPE_EXCEEDED_REVISION\b/g, "jatah revisi habis, bisa ditagih"],
  [/\bOUT_OF_SCOPE_NEW_FEATURE\b/g, "fitur baru, bisa ditagih"],
  [/\bREVISION_WITHIN_QUOTA\b/g, "masih jatah revisi"],
  [/\bNEEDS_HUMAN_CLARIFICATION\b/g, "perlu kamu cek"],
  [/\bIN_SCOPE\b/g, "sudah termasuk kontrak"],
  [/\s*\(revisions_remaining\)/gi, ""],
  [/\brevisions_remaining\b/gi, "sisa jatah revisi"],
  [
    /Tool\s+query_project_contract_baseline\s+berhasil\s+dieksekusi\s*\([^)]*\)\.?/gi,
    "Capi membuka kontrak terkunci proyek.",
  ],
  [
    /Tool\s+get_revision_and_change_history\s+berhasil\s+dieksekusi\s*\([^)]*\)\.?/gi,
    "Capi memeriksa sisa jatah revisi dan riwayat tambahan kerja.",
  ],
  [
    /Tool\s+calculate_change_order_quote\s+berhasil\s+dieksekusi\s*\([^)]*\)\.?/gi,
    "Capi menghitung biaya tambahan dan pergeseran tenggat dari tarif kontrak.",
  ],
  [
    /Tool\s+pause_for_human_approval\s+berhasil\s+dieksekusi\s*\([^)]*\)\.?/gi,
    "Capi menyiapkan usulan dan menahannya di Perlu disetujui.",
  ],
  [/\bditandai\s+PAID\b/g, "ditandai lunas"],
  [/\bSUCCESS\b/g, "berhasil"],
  [/\bFAILED\b/g, "gagal"],
  [/\bkontrak terkunci\s+kontrak\b/gi, "Kontrak"],
  [/\bAgen\s+/g, "Capi "],
  [/\bPengguna\s+/g, "Kamu "],
  [/\bChange\s+Order\b/gi, "tambahan kerja"],
  [/\bscope\s+creep\b/gi, "kerjaan tambahan di luar kontrak"],
  [/\bACTIVE_BASELINE\b/g, "kontrak terkunci"],
  [/\bSOW\b/g, "kontrak"],
];

/**
 * Membersihkan istilah teknis/enum mentah yang kadang muncul di ringkasan atau alasan
 * hasil AI tanpa mengubah data asli di server maupun kontrak API.
 */
export function humanizeAuditText(text: string | null | undefined): string {
  if (!text) return "";
  let cleaned = text.trim();
  for (const [pattern, replacement] of AUDIT_PROSE_REPLACEMENTS) {
    cleaned = cleaned.replace(pattern, replacement);
  }
  return cleaned;
}

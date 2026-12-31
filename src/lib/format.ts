const WIB_TIME_ZONE = "Asia/Jakarta";
const MS_PER_DAY = 86_400_000;
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export type DateInput = Date | string | number;

function toDate(value: DateInput): Date {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Tanggal tidak valid: ${String(value)}`);
  }
  return date;
}

/**
 * Format angka menjadi Rupiah tanpa desimal, mis. `formatRupiah(1500000)` -> `Rp 1.500.000`.
 */
export function formatRupiah(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(safeAmount);
}

/**
 * Format tanggal dalam zona waktu WIB, mis. `31 Desember 2026`.
 */
export function formatDateWIB(date: DateInput): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: WIB_TIME_ZONE,
  }).format(toDate(date));
}

/**
 * Format tanggal dan jam dalam WIB, mis. `31 Desember 2026, 14.05 WIB`.
 */
export function formatDateTimeWIB(date: DateInput): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: WIB_TIME_ZONE,
  }).format(toDate(date)) + " WIB";
}

/**
 * Jumlah hari kalender (WIB) sejak `dueDate` melewati jatuh tempo.
 * Mengembalikan `0` bila belum/tidak terlambat, dan bilangan bulat positif bila terlambat.
 */
export function daysOverdue(dueDate: DateInput, now: DateInput = new Date()): number {
  const due = toDate(dueDate);
  const reference = toDate(now);

  const dueDayNumber = Math.floor((due.getTime() + WIB_OFFSET_MS) / MS_PER_DAY);
  const todayNumber = Math.floor((reference.getTime() + WIB_OFFSET_MS) / MS_PER_DAY);

  return Math.max(0, todayNumber - dueDayNumber);
}

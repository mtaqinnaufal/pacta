import "server-only";

export const GEMINI_MODEL_ID = "gemini-helium";

export type GeminiThinkingLevel =
  | "minimal"
  | "low"
  | "medium"
  | "high"
  | "xhigh";

export interface GeminiModelCandidate {
  readonly id: string;
  readonly parseTimeoutMs: number;
  readonly auditTimeoutMs: number;
  readonly providerOptions?: {
    google: {
      thinkingConfig: {
        thinkingLevel: GeminiThinkingLevel;
      };
    };
  };
}

// Rantai model berurutan sesuai konfigurasi proyek:
// 1. gemini-helium (mendukung thinkingLevel "minimal", kuota Free Tier 20 RPD)
// 2. gemini-4-hydrogen (minimum thinkingLevel "low")
// 3. gemini-3.8-flash (minimum thinkingLevel "low")
// 4. gemini-3.5-flash-lite (default cepat tanpa override thinkingConfig)
export const GEMINI_MODEL_CHAIN: readonly GeminiModelCandidate[] = [
  {
    id: "gemini-helium",
    parseTimeoutMs: 35_000,
    auditTimeoutMs: 40_000,
    providerOptions: {
      google: {
        thinkingConfig: {
          thinkingLevel: "minimal",
        },
      },
    },
  },
  {
    id: "gemini-4-hydrogen",
    parseTimeoutMs: 15_000,
    auditTimeoutMs: 20_000,
    providerOptions: {
      google: {
        thinkingConfig: {
          thinkingLevel: "low",
        },
      },
    },
  },
  {
    id: "gemini-3.8-flash",
    parseTimeoutMs: 15_000,
    auditTimeoutMs: 20_000,
    providerOptions: {
      google: {
        thinkingConfig: {
          thinkingLevel: "low",
        },
      },
    },
  },
  {
    id: "gemini-3.5-flash-lite",
    parseTimeoutMs: 30_000,
    auditTimeoutMs: 45_000,
  },
] as const;

export const GEMINI_PROVIDER_OPTIONS = GEMINI_MODEL_CHAIN[0]!.providerOptions;

const RETRYABLE_STATUS_CODES = new Set([429, 500, 502, 503, 504]);
const RETRYABLE_MESSAGE_FRAGMENTS = [
  "timeout",
  "timed out",
  "aborted",
  "high demand",
  "unavailable",
  "overloaded",
  "rate limit",
  "quota",
  "resource_exhausted",
  "too many requests",
  "fetch failed",
  "econnreset",
];

/**
 * Mengembalikan true bila error berasal dari timeout, gangguan jaringan,
 * rate limit, atau kapasitas model sementara sehingga layak failover ke model berikutnya.
 */
export function isRetryableModelFailure(
  error: unknown,
  seen: Set<unknown> = new Set(),
): boolean {
  if (!error || typeof error !== "object" || seen.has(error)) {
    return false;
  }
  seen.add(error);

  const err = error as {
    name?: string;
    message?: string;
    statusCode?: number;
    status?: number;
    cause?: unknown;
    lastError?: unknown;
  };

  const name = err.name ?? "";
  const message = (err.message ?? "").toLowerCase();
  const status = err.statusCode ?? err.status;

  if (
    name === "TimeoutError" ||
    name === "AbortError" ||
    name === "AI_RetryError"
  ) {
    return true;
  }

  if (typeof status === "number" && RETRYABLE_STATUS_CODES.has(status)) {
    return true;
  }

  if (RETRYABLE_MESSAGE_FRAGMENTS.some((fragment) => message.includes(fragment))) {
    return true;
  }

  if (err.lastError && isRetryableModelFailure(err.lastError, seen)) {
    return true;
  }

  if (err.cause && isRetryableModelFailure(err.cause, seen)) {
    return true;
  }

  return false;
}

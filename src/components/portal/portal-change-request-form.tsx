"use client";

import type { FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MessageSquarePlus,
  Send,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PORTAL_COPY } from "@/lib/copy/labels";
import { formatDateTimeWIB } from "@/lib/format";
import { cn } from "@/lib/utils";

const MIN_CHANGE_REQUEST_LENGTH = 10;
const MAX_CHANGE_REQUEST_LENGTH = 5000;

function safeFormatDateTime(date: string | null): string {
  if (!date) return "—";
  try {
    return formatDateTimeWIB(date);
  } catch {
    return date;
  }
}

export interface PortalChangeRequestFormProps {
  message: string;
  submitting: boolean;
  error: string | null;
  submittedRequest: { id: string; created_at: string } | null;
  onMessageChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function PortalChangeRequestForm({
  message,
  submitting,
  error,
  submittedRequest,
  onMessageChange,
  onSubmit,
}: PortalChangeRequestFormProps) {
  const trimmedLen = message.trim().length;

  return (
    <section aria-labelledby="portal-change-request-heading">
      <Card className="border border-border/80 shadow-sm ring-0">
        <CardHeader className="pb-3">
          <CardTitle
            id="portal-change-request-heading"
            className="flex items-center gap-2 font-heading text-lg font-bold tracking-tight text-foreground"
          >
            <MessageSquarePlus
              className="size-5 text-primary"
              aria-hidden="true"
            />
            {PORTAL_COPY.changeRequestTitle}
          </CardTitle>
          <CardDescription className="text-xs leading-relaxed sm:text-sm">
            {PORTAL_COPY.changeRequestDescription}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {submittedRequest ? (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-[14px] border border-success/35 bg-success/10 px-3.5 py-3 text-xs text-foreground"
            >
              <CheckCircle2
                className="mt-0.5 size-4 shrink-0 text-success"
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-0.5">
                <p className="font-semibold text-success">
                  Permintaan perubahan berhasil diterima
                </p>
                <p className="text-muted-foreground break-words">
                  Tercatat pada {safeFormatDateTime(submittedRequest.created_at)}.
                  Pelaksana proyek akan meninjau permintaan Anda terlebih
                  dahulu.
                </p>
              </div>
            </div>
          ) : null}

          <form onSubmit={onSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label
                  htmlFor="change-request-message"
                  className="text-xs font-medium text-foreground"
                >
                  Deskripsi permintaan perubahan
                </Label>
                <span
                  className={cn(
                    "text-[11px] tabular-nums",
                    trimmedLen > 0 && trimmedLen < MIN_CHANGE_REQUEST_LENGTH
                      ? "text-destructive"
                      : "text-muted-foreground",
                  )}
                >
                  {message.length.toLocaleString("id-ID")} /{" "}
                  {MAX_CHANGE_REQUEST_LENGTH.toLocaleString("id-ID")}
                </span>
              </div>
              <Textarea
                id="change-request-message"
                value={message}
                onChange={(event) => onMessageChange(event.target.value)}
                minLength={MIN_CHANGE_REQUEST_LENGTH}
                maxLength={MAX_CHANGE_REQUEST_LENGTH}
                rows={4}
                placeholder="Contoh: Mohon tambahkan fitur ekspor laporan penjualan ke Excel dan notifikasi WhatsApp untuk pesanan baru…"
                disabled={submitting}
                className="text-base md:text-sm"
              />
              <p className="text-[11px] text-muted-foreground">
                Minimal {MIN_CHANGE_REQUEST_LENGTH} karakter.
              </p>
            </div>

            {error ? (
              <p
                role="alert"
                className="flex items-center gap-1.5 text-xs font-medium text-destructive"
              >
                <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
                {error}
              </p>
            ) : null}

            <div className="flex justify-end">
              <Button
                type="submit"
                variant="outline"
                disabled={submitting || trimmedLen < MIN_CHANGE_REQUEST_LENGTH}
                className="h-11 w-full rounded-full px-5 text-sm font-semibold sm:w-auto"
              >
                {submitting ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="size-4" aria-hidden="true" />
                )}
                {submitting
                  ? "Mengirim permintaan…"
                  : "Kirim permintaan perubahan"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </section>
  );
}

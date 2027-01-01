"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AlertTriangle, Mail, XCircle } from "lucide-react";

import {
  TONE_LABEL_MAP,
  TONE_META,
} from "@/components/approvals/approval-meta";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { APPROVAL_COPY } from "@/lib/copy/labels";
import { cn } from "@/lib/utils";
import type { ToneDraft, ToneKey } from "@/types/database";

const MAX_SUBJECT_LENGTH = 200;
const MAX_BODY_LENGTH = 5000;

export interface ApprovalMessageSectionProps {
  isPending: boolean;
  isAnySubmitting: boolean;
  clientName: string;
  clientEmail: string | null;
  selectedTone: ToneKey;
  pendingTone: ToneKey | null;
  isMessageDirty: boolean;
  subject: string;
  body: string;
  readOnlyMessage: ToneDraft | null;
  readOnlyTone: ToneKey | null;
  actionError: string | null;
  onToneClick: (tone: ToneKey) => void;
  onConfirmToneOverwrite: (tone: ToneKey) => void;
  onCancelToneOverwrite: () => void;
  onSubjectChange: (value: string) => void;
  onBodyChange: (value: string) => void;
}

export function ApprovalMessageSection({
  isPending,
  isAnySubmitting,
  clientName,
  clientEmail,
  selectedTone,
  pendingTone,
  isMessageDirty,
  subject,
  body,
  readOnlyMessage,
  readOnlyTone,
  actionError,
  onToneClick,
  onConfirmToneOverwrite,
  onCancelToneOverwrite,
  onSubjectChange,
  onBodyChange,
}: ApprovalMessageSectionProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const activeToneMeta = TONE_META.find((t) => t.key === selectedTone);

  return (
    <section
      aria-labelledby="approval-section-3-heading"
      data-slot="approval-section-message"
    >
      <Card className="border border-border/80 ring-0">
        <CardHeader className="pb-3">
          <div className="flex items-start gap-3">
            <span
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground"
              aria-hidden="true"
            >
              3
            </span>
            <div className="min-w-0 space-y-0.5">
              <CardTitle
                id="approval-section-3-heading"
                className="font-heading text-base font-bold sm:text-lg"
              >
                Pesan ke klien
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                {isPending
                  ? APPROVAL_COPY.toneSectionDescription
                  : "Email akhir yang tercatat untuk usulan ini."}
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {isPending ? (
            <>
              {/* Tombol geser 3 nada bahasa */}
              <div className="space-y-2">
                <div
                  role="group"
                  aria-label="Pilih gaya bahasa pesan ke klien"
                  className="grid grid-cols-3 gap-1 rounded-[16px] border border-border/80 bg-muted/40 p-1"
                >
                  {TONE_META.map((tone) => {
                    const isActive = selectedTone === tone.key;
                    return (
                      <button
                        key={tone.key}
                        type="button"
                        data-slot={`tone-btn-${tone.key}`}
                        aria-pressed={isActive}
                        disabled={isAnySubmitting}
                        onClick={() => onToneClick(tone.key)}
                        className={cn(
                          "relative flex min-h-11 items-center justify-center rounded-[12px] px-2.5 py-2 text-center text-xs font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 sm:text-sm",
                          isActive
                            ? "text-primary"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {isActive ? (
                          <motion.span
                            layoutId="approval-tone-pill"
                            aria-hidden="true"
                            transition={
                              prefersReducedMotion
                                ? { duration: 0 }
                                : {
                                    type: "spring",
                                    stiffness: 380,
                                    damping: 30,
                                  }
                            }
                            className="absolute inset-0 rounded-[12px] bg-card shadow-xs ring-1 ring-primary/25"
                          />
                        ) : null}
                        <span className="relative z-10">{tone.label}</span>
                      </button>
                    );
                  })}
                </div>

                {activeToneMeta ? (
                  <p className="text-xs text-muted-foreground">
                    Gaya{" "}
                    <strong className="font-semibold text-foreground">
                      {activeToneMeta.label}
                    </strong>{" "}
                    — {activeToneMeta.tagline}.
                  </p>
                ) : null}
              </div>

              {/* Guard konfirmasi bila pesan sudah disunting manual */}
              {pendingTone ? (
                <div
                  role="alertdialog"
                  aria-label="Konfirmasi ganti gaya bahasa"
                  data-slot="tone-dirty-guard"
                  className="flex flex-col gap-3 rounded-[16px] border border-warning/75 bg-warning/25 p-3.5 text-xs text-warning-foreground sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle
                      className="mt-0.5 size-4 shrink-0"
                      aria-hidden="true"
                    />
                    <p className="leading-relaxed">
                      Kamu sudah menyunting pesan ini secara manual. Pindah ke
                      gaya <strong>{TONE_LABEL_MAP[pendingTone]}</strong> akan
                      mengganti teks yang kamu ubah.
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={onCancelToneOverwrite}
                      className="h-9 bg-card text-xs text-foreground"
                    >
                      Batal
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      data-slot="confirm-tone-overwrite"
                      onClick={() => onConfirmToneOverwrite(pendingTone)}
                      className="h-9 text-xs"
                    >
                      Ganti &amp; timpa
                    </Button>
                  </div>
                </div>
              ) : null}

              {/* Pratinjau + editor berbentuk surat/email */}
              <div className="overflow-hidden rounded-[18px] border border-border/80 bg-card shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-muted/35 px-4 py-3 text-xs">
                  <div className="flex min-w-0 items-center gap-2">
                    <Mail
                      className="size-3.5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span className="truncate text-muted-foreground">
                      Kepada:{" "}
                      <strong className="font-semibold text-foreground">
                        {clientName}
                      </strong>
                      {clientEmail ? ` <${clientEmail}>` : ""}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="font-medium text-primary">
                      Gaya {TONE_LABEL_MAP[selectedTone]}
                    </span>
                    {isMessageDirty ? (
                      <>
                        <span
                          className="text-muted-foreground/60"
                          aria-hidden="true"
                        >
                          ·
                        </span>
                        <span className="font-semibold text-amber-800">
                          Disunting manual
                        </span>
                      </>
                    ) : null}
                  </div>
                </div>

                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={selectedTone}
                    initial={
                      prefersReducedMotion ? { opacity: 1 } : { opacity: 0.45 }
                    }
                    animate={{ opacity: 1 }}
                    exit={
                      prefersReducedMotion ? { opacity: 1 } : { opacity: 0.45 }
                    }
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className="space-y-4 p-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <Label
                          htmlFor="final-message-subject"
                          className="text-xs font-medium text-muted-foreground"
                        >
                          Subjek email
                        </Label>
                        <span
                          className={cn(
                            "text-[11px] tabular-nums",
                            subject.length > MAX_SUBJECT_LENGTH
                              ? "text-destructive"
                              : "text-muted-foreground",
                          )}
                        >
                          {subject.length}/{MAX_SUBJECT_LENGTH}
                        </span>
                      </div>
                      <Input
                        id="final-message-subject"
                        maxLength={MAX_SUBJECT_LENGTH}
                        value={subject}
                        disabled={isAnySubmitting}
                        onChange={(e) => onSubjectChange(e.target.value)}
                        placeholder="Subjek email untuk klien…"
                        className="h-10 bg-muted/20 font-medium"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <Label
                          htmlFor="final-message-body"
                          className="text-xs font-medium text-muted-foreground"
                        >
                          Isi pesan
                        </Label>
                        <span
                          className={cn(
                            "text-[11px] tabular-nums",
                            body.length > MAX_BODY_LENGTH
                              ? "text-destructive"
                              : "text-muted-foreground",
                          )}
                        >
                          {body.length}/{MAX_BODY_LENGTH}
                        </span>
                      </div>
                      <Textarea
                        id="final-message-body"
                        maxLength={MAX_BODY_LENGTH}
                        value={body}
                        disabled={isAnySubmitting}
                        onChange={(e) => onBodyChange(e.target.value)}
                        rows={10}
                        placeholder="Tulis atau sesuaikan isi email kepada klien…"
                        className="min-h-52 resize-y bg-muted/20 text-base leading-relaxed md:text-sm"
                      />
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {actionError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-[14px] border border-destructive/35 bg-[var(--luar-lembut)] p-3 text-xs text-destructive"
                >
                  <XCircle
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <p className="break-words">{actionError}</p>
                </div>
              ) : null}
            </>
          ) : readOnlyMessage &&
            (readOnlyMessage.subject || readOnlyMessage.body) ? (
            <div className="overflow-hidden rounded-[18px] border border-border/80 bg-card">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-muted/35 px-4 py-3 text-xs">
                <span className="truncate text-muted-foreground">
                  Kepada:{" "}
                  <strong className="font-semibold text-foreground">
                    {clientName}
                  </strong>
                  {clientEmail ? ` <${clientEmail}>` : ""}
                </span>
                {readOnlyTone ? (
                  <span className="text-[11px] font-medium text-muted-foreground">
                    Gaya: {TONE_LABEL_MAP[readOnlyTone]}
                  </span>
                ) : null}
              </div>
              <div className="space-y-3 p-4">
                <div>
                  <p className="text-[11px] text-muted-foreground">Subjek</p>
                  <p className="mt-0.5 text-sm font-semibold text-foreground break-words">
                    {readOnlyMessage.subject}
                  </p>
                </div>
                <Separator />
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-foreground/90 break-words sm:text-sm">
                  {readOnlyMessage.body}
                </p>
              </div>
            </div>
          ) : (
            <p className="rounded-[14px] border border-dashed border-border bg-muted/25 px-4 py-6 text-center text-xs text-muted-foreground">
              Tidak ada pesan email yang tersimpan untuk usulan ini.
            </p>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

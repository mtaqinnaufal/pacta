"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type DemoLoginButtonProps = {
  label?: string;
  loadingLabel?: string;
  size?: "sm" | "default" | "lg";
  variant?: "default" | "outline" | "secondary" | "ghost";
  showSparkle?: boolean;
  showArrow?: boolean;
  showInlineError?: boolean;
  className?: string;
};

export function DemoLoginButton({
  label = "Coba Akun Demo Instan",
  loadingLabel = "Menyiapkan akun demo…",
  size = "lg",
  variant = "default",
  showSparkle = true,
  showArrow = true,
  showInlineError = false,
  className,
}: DemoLoginButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleDemoLogin() {
    if (loading) return;
    setLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/demo/login", {
        method: "POST",
        headers: { Accept: "application/json" },
        cache: "no-store",
      });

      const data = (await response.json().catch(() => null)) as
        | { error?: string; redirectTo?: string }
        | null;

      if (!response.ok) {
        throw new Error(
          data?.error ?? "Gagal masuk dengan akun demo. Silakan coba lagi.",
        );
      }

      toast.success("Berhasil masuk sebagai Akun Demo.");
      router.replace(data?.redirectTo ?? "/dashboard");
      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Tidak dapat terhubung ke server. Silakan coba lagi.";
      setErrorMessage(message);
      toast.error(message);
      setLoading(false);
    }
  }

  return (
    <div className={cn(showInlineError ? "flex flex-col gap-2" : "inline-flex")}>
      <Button
        type="button"
        size={size}
        variant={variant}
        disabled={loading}
        onClick={handleDemoLogin}
        className={className}
      >
        {loading ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            <span>{loadingLabel}</span>
          </>
        ) : (
          <>
            {showSparkle ? (
              <Sparkles className="size-4" aria-hidden="true" />
            ) : null}
            <span>{label}</span>
            {showArrow ? (
              <ArrowRight className="size-4" aria-hidden="true" />
            ) : null}
          </>
        )}
      </Button>
      {showInlineError && errorMessage ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}

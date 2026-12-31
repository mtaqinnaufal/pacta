import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Lock, Scale, ShieldCheck, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

export const metadata: Metadata = {
  title: "Masuk",
  description: "Masuk ke akun Pacta atau coba akun demo sandbox.",
};

export default function LoginPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Scale className="size-5" aria-hidden="true" />
          </span>
          <span className="font-heading text-lg font-semibold tracking-tight">
            Pacta
          </span>
        </Link>
        <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
          <Link href="/">
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Kembali ke beranda
          </Link>
        </Button>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:py-14">
        <div className="w-full max-w-md space-y-4">
          <Card className="border border-border/80 shadow-sm ring-0">
            <CardHeader className="space-y-1.5">
              <Badge
                variant="outline"
                className="mb-1 h-5 w-fit border-primary/25 text-[11px] text-primary"
              >
                Akses Akun
              </Badge>
              <CardTitle className="font-heading text-2xl font-semibold tracking-tight">
                Masuk ke Pacta
              </CardTitle>
              <CardDescription className="leading-relaxed">
                Kelola kontrak, persetujuan, dan tagihan proyek Anda dalam satu
                tempat.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5">
              <Button asChild size="lg" className="h-10 w-full">
                <Link href="/dashboard">
                  <Sparkles className="size-4" aria-hidden="true" />
                  Masuk Instan dengan Akun Demo
                </Link>
              </Button>

              <div className="flex items-center gap-3">
                <Separator className="flex-1" />
                <span className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  atau dengan email
                </span>
                <Separator className="flex-1" />
              </div>

              <form className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="nama@studio.id"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Kata sandi</Label>
                    <span className="text-[11px] text-muted-foreground">
                      Lupa kata sandi?
                    </span>
                  </div>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Masukkan kata sandi"
                  />
                </div>
                <Button type="button" variant="outline" size="lg" className="h-10 w-full">
                  <Lock className="size-4" aria-hidden="true" />
                  Masuk dengan Email
                </Button>
              </form>

              <p className="rounded-lg border border-border bg-muted/50 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                Autentikasi email &amp; kata sandi Supabase dihubungkan pada tahap
                implementasi F5. Untuk sekarang, gunakan tombol akun demo di atas.
              </p>
            </CardContent>

            <CardFooter className="border-t border-border/70 bg-muted/30 text-xs text-muted-foreground">
              <ShieldCheck className="mr-1.5 size-3.5 shrink-0 text-success" aria-hidden="true" />
              Akun demo memakai data sintetis dan Midtrans Sandbox.
            </CardFooter>
          </Card>
        </div>
      </main>
    </div>
  );
}

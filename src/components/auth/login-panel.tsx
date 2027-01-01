"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Loader2,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";

import { Capi } from "@/components/mascot/capi";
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
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { DEMO_LABELS, humanizeApiError } from "@/lib/copy/labels";
import { createClient } from "@/lib/supabase/client";

const DEMO_HIGHLIGHTS = DEMO_LABELS.resetDialogItems;

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Email atau kata sandi salah.";
  }
  if (lower.includes("email not confirmed")) {
    return "Email belum dikonfirmasi. Cek kotak masuk email Anda terlebih dahulu.";
  }
  if (lower.includes("user already registered")) {
    return "Email sudah terdaftar. Silakan gunakan tab Masuk.";
  }
  if (lower.includes("password should be at least")) {
    return "Kata sandi minimal 6 karakter.";
  }
  if (lower.includes("rate limit") || lower.includes("too many")) {
    return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
  }
  if (lower.includes("unable to validate email") || lower.includes("invalid email")) {
    return "Format email tidak valid.";
  }
  return "Terjadi kesalahan autentikasi. Silakan coba lagi.";
}

type AuthTab = "masuk" | "daftar";

export function LoginPanel({ redirectTo }: { redirectTo: string }) {
  const router = useRouter();

  const [tab, setTab] = useState<AuthTab>("masuk");
  const [demoLoading, setDemoLoading] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  const [fullName, setFullName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [registerEmail, setRegisterEmail] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");
  const [registerLoading, setRegisterLoading] = useState(false);

  async function handleDemoLogin() {
    if (demoLoading) return;
    setDemoLoading(true);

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
        throw new Error(humanizeApiError(data?.error, DEMO_LABELS.loginError));
      }

      toast.success(DEMO_LABELS.loginSuccess);
      router.replace(data?.redirectTo ?? "/dashboard");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? humanizeApiError(error.message, DEMO_LABELS.loginError)
          : DEMO_LABELS.loginError,
      );
      setDemoLoading(false);
    }
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!loginEmail.trim() || !loginPassword) {
      toast.error("Email dan kata sandi wajib diisi.");
      return;
    }

    setLoginLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: loginEmail.trim(),
        password: loginPassword,
      });

      if (error) {
        toast.error(translateAuthError(error.message));
        return;
      }

      toast.success("Berhasil masuk.");
      router.push(redirectTo);
      router.refresh();
    } catch {
      toast.error("Tidak dapat terhubung ke layanan autentikasi. Coba lagi.");
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!registerEmail.trim() || !registerPassword) {
      toast.error("Email dan kata sandi wajib diisi.");
      return;
    }
    if (registerPassword.length < 8) {
      toast.error("Kata sandi minimal 8 karakter.");
      return;
    }

    setRegisterLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email: registerEmail.trim(),
        password: registerPassword,
        options: {
          data: {
            full_name: fullName.trim(),
            business_name: businessName.trim(),
          },
          emailRedirectTo: `${window.location.origin}${redirectTo}`,
        },
      });

      if (error) {
        toast.error(translateAuthError(error.message));
        return;
      }

      if (data.session) {
        toast.success("Akun berhasil dibuat. Selamat datang di Pacta!");
        router.push(redirectTo);
        router.refresh();
      } else {
        toast.success(
          "Pendaftaran berhasil. Cek email Anda untuk verifikasi, lalu masuk.",
        );
        setLoginEmail(registerEmail.trim());
        setTab("masuk");
      }
    } catch {
      toast.error("Tidak dapat terhubung ke layanan autentikasi. Coba lagi.");
    } finally {
      setRegisterLoading(false);
    }
  }

  return (
    <div className="grid w-full max-w-5xl items-start gap-5 lg:grid-cols-[0.95fr_1.05fr] lg:gap-6">
      {/* Kartu Demo menonjol */}
      <Card className="order-1 overflow-hidden border border-primary/25 bg-primary text-primary-foreground shadow-md ring-0 lg:sticky lg:top-8">
        <CardHeader className="space-y-3">
          <Badge className="h-6 w-fit gap-1.5 rounded-full bg-primary-foreground/15 px-3 text-[11px] font-medium text-primary-foreground hover:bg-primary-foreground/15">
            <Sparkles className="size-3" aria-hidden="true" />
            {DEMO_LABELS.badge}
          </Badge>
          <CardTitle className="font-heading text-2xl leading-tight font-bold tracking-tight sm:text-[1.7rem]">
            <h1>{DEMO_LABELS.loginCta}</h1>
          </CardTitle>
          <CardDescription className="text-sm leading-relaxed text-primary-foreground/85">
            Satu klik untuk langsung melihat ruang kerja Pacta lengkap dengan
            3 proyek contoh—tanpa daftar dan tanpa email verifikasi.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          <Button
            type="button"
            size="lg"
            onClick={handleDemoLogin}
            disabled={demoLoading}
            className="h-auto min-h-11 w-full gap-2 bg-card px-4 py-3 text-sm font-semibold whitespace-normal text-primary shadow-sm hover:bg-card/90 disabled:opacity-80"
          >
            {demoLoading ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                {DEMO_LABELS.loginLoading}
              </>
            ) : (
              <>
                <LogIn className="size-4" aria-hidden="true" />
                {DEMO_LABELS.loginCta}
              </>
            )}
          </Button>

          <div className="rounded-[14px] border border-primary-foreground/20 bg-primary-foreground/10 p-4">
            <p className="mb-2.5 text-xs font-semibold text-primary-foreground">
              3 proyek contoh yang sudah disiapkan
            </p>
            <ul className="space-y-2.5">
              {DEMO_HIGHLIGHTS.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2 text-xs leading-relaxed text-primary-foreground/90"
                >
                  <CheckCircle2
                    className="mt-0.5 size-3.5 shrink-0 text-primary-foreground"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </CardContent>

        <CardFooter className="border-t border-primary-foreground/15 bg-primary-foreground/5 text-xs leading-relaxed text-primary-foreground/85">
          <ShieldCheck className="mr-1.5 size-3.5 shrink-0" aria-hidden="true" />
          Semua data contoh, memakai pembayaran uji coba, dan bisa diulang dari
          awal kapan saja.
        </CardFooter>
      </Card>

      {/* Kartu Masuk / Daftar reguler dengan Capi mengintip dari atas kartu */}
      <div className="relative order-2 pt-14 lg:pt-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-2 left-1/2 z-10 -translate-x-1/2"
        >
          <Capi state="wave" coverEyes={passwordFocused} size={110} />
        </div>
        <Card className="glass relative pt-6 shadow-sm ring-0">
        <CardHeader className="space-y-1.5">
          <CardTitle className="font-heading text-xl font-bold tracking-tight">
            Pakai akunmu sendiri
          </CardTitle>
          <CardDescription className="leading-relaxed">
            Masuk atau daftar dengan email dan kata sandi untuk menyimpan
            proyek dan kontrakmu sendiri.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <Tabs
            value={tab}
            onValueChange={(value) => setTab(value as AuthTab)}
            className="gap-5"
          >
            <TabsList className="grid h-10 w-full grid-cols-2">
              <TabsTrigger value="masuk" className="h-7">
                Masuk
              </TabsTrigger>
              <TabsTrigger value="daftar" className="h-7">
                Daftar
              </TabsTrigger>
            </TabsList>

            <TabsContent value="masuk">
              <form onSubmit={handleLogin} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="login-email">Email</Label>
                  <Input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="nama@studio.id"
                    value={loginEmail}
                    onChange={(event) => setLoginEmail(event.target.value)}
                    disabled={loginLoading}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="login-password">Kata sandi</Label>
                  <Input
                    id="login-password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Masukkan kata sandi"
                    value={loginPassword}
                    onChange={(event) => setLoginPassword(event.target.value)}
                    onFocus={() => setPasswordFocused(true)}
                    onBlur={() => setPasswordFocused(false)}
                    disabled={loginLoading}
                  />
                </div>
                <Button
                  type="submit"
                  size="lg"
                  className="h-10 w-full"
                  disabled={loginLoading}
                >
                  {loginLoading ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Lock className="size-4" aria-hidden="true" />
                  )}
                  {loginLoading ? "Memproses…" : "Masuk dengan Email"}
                </Button>
              </form>

              <div className="mt-5 flex items-center gap-3">
                <Separator className="flex-1" />
                <span className="text-[11px] text-muted-foreground">atau</span>
                <Separator className="flex-1" />
              </div>

              <p className="mt-4 text-center text-xs leading-relaxed text-muted-foreground">
                Ingin langsung mencoba tanpa mendaftar?{" "}
                <button
                  type="button"
                  onClick={handleDemoLogin}
                  disabled={demoLoading}
                  className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline disabled:opacity-60"
                >
                  Pakai akun coba
                  <ArrowRight className="size-3" aria-hidden="true" />
                </button>
              </p>
            </TabsContent>

            <TabsContent value="daftar">
              <form onSubmit={handleRegister} className="space-y-4" noValidate>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="register-full-name">Nama lengkap</Label>
                    <Input
                      id="register-full-name"
                      name="full_name"
                      autoComplete="name"
                      placeholder="Nama sesuai kontrak"
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      disabled={registerLoading}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="register-business-name">
                      Nama bisnis / studio
                    </Label>
                    <Input
                      id="register-business-name"
                      name="business_name"
                      autoComplete="organization"
                      placeholder="Contoh: Studio Nusantara"
                      value={businessName}
                      onChange={(event) => setBusinessName(event.target.value)}
                      disabled={registerLoading}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="register-email">Email</Label>
                  <div className="relative">
                    <Mail
                      className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <Input
                      id="register-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      placeholder="nama@studio.id"
                      className="pl-9"
                      value={registerEmail}
                      onChange={(event) => setRegisterEmail(event.target.value)}
                      disabled={registerLoading}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="register-password">Kata sandi</Label>
                  <Input
                    id="register-password"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Minimal 8 karakter"
                    value={registerPassword}
                    onChange={(event) =>
                      setRegisterPassword(event.target.value)
                    }
                    onFocus={() => setPasswordFocused(true)}
                    onBlur={() => setPasswordFocused(false)}
                    disabled={registerLoading}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Gunakan minimal 8 karakter agar akun Anda aman.
                  </p>
                </div>
                <Button
                  type="submit"
                  size="lg"
                  className="h-10 w-full"
                  disabled={registerLoading}
                >
                  {registerLoading ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <UserPlus className="size-4" aria-hidden="true" />
                  )}
                  {registerLoading ? "Membuat akun…" : "Daftar Akun"}
                </Button>
              </form>

              <p className="mt-4 rounded-[14px] border border-border bg-card/80 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                <FileText className="mr-1.5 inline size-3.5 align-[-2px]" aria-hidden="true" />
                Setelah mendaftar, cek kotak masuk emailmu bila diminta
                konfirmasi akun.
              </p>
            </TabsContent>
          </Tabs>
        </CardContent>

        <CardFooter className="border-t border-border/70 bg-card/50 text-xs text-muted-foreground">
          <ShieldCheck
            className="mr-1.5 size-3.5 shrink-0 text-success"
            aria-hidden="true"
          />
          Tidak ada yang terkirim ke klien tanpa izinmu.
        </CardFooter>
      </Card>
      </div>
    </div>
  );
}

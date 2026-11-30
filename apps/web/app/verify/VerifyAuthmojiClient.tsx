"use client";

import type { AuthmojiMethod } from "@authmoji/better-auth/client";
import { Checkbox } from "@shipworthy/ui/components/checkbox";
import { Input } from "@shipworthy/ui/components/input";
import { Label } from "@shipworthy/ui/components/label";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@shipworthy/ui/components/tabs";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useCallback, useEffect, useState } from "react";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { EmojiGrid } from "@/components/EmojiGrid";
import { authClient } from "@/lib/auth-client";

type VerifyTab = AuthmojiMethod | "backup";

interface ChallengeState {
  choices: string[];
  length: number;
  expiresAt: string;
}

export function VerifyAuthmojiClient({
  availableMethods,
}: {
  availableMethods: AuthmojiMethod[];
}) {
  const router = useRouter();
  const initialTab: VerifyTab = availableMethods[0] ?? "totp";
  const [activeTab, setActiveTab] = useState<VerifyTab>(initialTab);
  const [trustDevice, setTrustDevice] = useState(false);

  const [otpChallenge, setOtpChallenge] = useState<ChallengeState | null>(null);
  const [otpSelected, setOtpSelected] = useState<string[]>([]);
  const [otpLoading, setOtpLoading] = useState(false);

  const [totpChallenge, setTotpChallenge] = useState<ChallengeState | null>(
    null
  );
  const [totpSelected, setTotpSelected] = useState<string[]>([]);
  const [totpCodeInput, setTotpCodeInput] = useState("");
  const [totpLoading, setTotpLoading] = useState(false);
  const [totpSecondsLeft, setTotpSecondsLeft] = useState<number | null>(null);

  const [backupCode, setBackupCode] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState("");

  const hasOtp = availableMethods.includes("otp");
  const hasTotp = availableMethods.includes("totp");

  const loadOtpChallenge = useCallback(async () => {
    setOtpLoading(true);
    setError("");
    setOtpSelected([]);
    try {
      const result = await authClient.authmoji.sendOtp();
      if (result.error) {
        setError(result.error.message || "Failed to send Authmoji OTP.");
      } else if (result.data) {
        setOtpChallenge({
          choices: result.data.choices,
          length: result.data.length,
          expiresAt: result.data.expiresAt,
        });
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to send Authmoji OTP."
      );
    } finally {
      setOtpLoading(false);
    }
  }, []);

  const loadTotpChallenge = useCallback(async () => {
    setTotpLoading(true);
    setError("");
    setTotpSelected([]);
    try {
      const result = await authClient.authmoji.getTotpChallenge();
      if (result.error) {
        setError(
          result.error.message || "Failed to load Authmoji TOTP challenge."
        );
      } else if (result.data) {
        setTotpChallenge({
          choices: result.data.choices,
          length: result.data.length,
          expiresAt: result.data.expiresAt,
        });
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load Authmoji TOTP challenge."
      );
    } finally {
      setTotpLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "otp" && !otpChallenge && !otpLoading) {
      void loadOtpChallenge();
    } else if (activeTab === "totp" && !totpChallenge && !totpLoading) {
      void loadTotpChallenge();
    }
  }, [
    activeTab,
    loadOtpChallenge,
    loadTotpChallenge,
    otpChallenge,
    otpLoading,
    totpChallenge,
    totpLoading,
  ]);

  // Keep TOTP countdown ticking and refresh deterministic grid when the time step rotates.
  useEffect(() => {
    if (activeTab !== "totp" || !totpChallenge) {
      return;
    }

    const expiresMs = Date.parse(totpChallenge.expiresAt);
    if (!Number.isFinite(expiresMs)) {
      return;
    }

    const updateTimer = () => {
      const remaining = Math.max(0, Math.ceil((expiresMs - Date.now()) / 1000));
      setTotpSecondsLeft(remaining);
      if (remaining === 0) {
        void loadTotpChallenge();
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [activeTab, loadTotpChallenge, totpChallenge]);

  const handleVerifyOtp = async () => {
    if (otpSelected.length === 0 || isVerifying) {
      return;
    }
    setIsVerifying(true);
    setError("");

    try {
      const result = await authClient.authmoji.verifyOtp({
        emojis: otpSelected,
        trustDevice,
      });

      if (result.error) {
        setError(result.error.message || "Incorrect Authmoji sequence.");
        setOtpSelected([]);
        setIsVerifying(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to verify Authmoji OTP."
      );
      setIsVerifying(false);
    }
  };

  const handleVerifyTotp = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    const trimmedCode = totpCodeInput.trim();
    if ((totpSelected.length === 0 && !trimmedCode) || isVerifying) {
      return;
    }

    setIsVerifying(true);
    setError("");

    try {
      const result = await authClient.authmoji.verifyTotp(
        trimmedCode
          ? { code: trimmedCode, trustDevice }
          : { emojis: totpSelected, trustDevice }
      );

      if (result.error) {
        setError(result.error.message || "Incorrect Authmoji TOTP sequence.");
        setTotpSelected([]);
        setIsVerifying(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to verify Authmoji TOTP."
      );
      setIsVerifying(false);
    }
  };

  const handleVerifyBackupCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = backupCode.trim();
    if (!trimmed || isVerifying) {
      return;
    }

    setIsVerifying(true);
    setError("");

    try {
      const result = await authClient.authmoji.verifyBackupCode({
        code: trimmed,
        trustDevice,
      });

      if (result.error) {
        setError(result.error.message || "Invalid backup code.");
        setIsVerifying(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to verify backup code."
      );
      setIsVerifying(false);
    }
  };

  const subtitle =
    activeTab === "otp"
      ? "Tap the emojis in the order they were sent to you."
      : activeTab === "totp"
        ? "Tap or enter your current Authmoji TOTP sequence."
        : "Enter one of your single-use recovery backup codes.";

  return (
    <Card
      emoji="🔐"
      title="Verify your Authmoji"
      subtitle={subtitle}
      loading={otpLoading || totpLoading}
    >
      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          setError("");
          setActiveTab(value as VerifyTab);
        }}
        className="mt-6 w-72"
      >
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="totp" disabled={!hasTotp}>
            TOTP
          </TabsTrigger>
          <TabsTrigger value="otp" disabled={!hasOtp}>
            OTP
          </TabsTrigger>
          <TabsTrigger value="backup">Backup</TabsTrigger>
        </TabsList>

        <TabsContent value="totp" className="mt-5 flex flex-col gap-4">
          {totpChallenge && totpChallenge.choices.length > 0 ? (
            <form
              onSubmit={(event) => {
                void handleVerifyTotp(event);
              }}
              className="flex flex-col gap-4"
            >
              <EmojiGrid
                choices={totpChallenge.choices}
                selected={totpSelected}
                onChange={setTotpSelected}
                maxLength={totpChallenge.length}
                disabled={isVerifying}
                autoFocus
              />

              <div className="text-muted-foreground flex items-center justify-between text-xs">
                <span>
                  Select {totpChallenge.length} emoji
                  {totpChallenge.length === 1 ? "" : "s"}
                </span>
                {totpSecondsLeft !== null ? (
                  <span className="tabular-nums">
                    Rotates in {totpSecondsLeft}s
                  </span>
                ) : null}
              </div>

              <Button
                type="submit"
                disabled={
                  isVerifying ||
                  (totpSelected.length === 0 && !totpCodeInput.trim())
                }
              >
                {isVerifying ? "Verifying..." : "Verify TOTP"}
              </Button>
            </form>
          ) : (
            <form
              onSubmit={(event) => {
                void handleVerifyTotp(event);
              }}
              className="flex flex-col gap-4"
            >
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="totp-code">Emoji TOTP sequence</Label>
                <Input
                  id="totp-code"
                  type="text"
                  placeholder="😍🤩🍣"
                  value={totpCodeInput}
                  onChange={(e) => setTotpCodeInput(e.currentTarget.value)}
                  className="h-11 text-center text-xl"
                />
              </div>
              <Button
                type="submit"
                disabled={isVerifying || !totpCodeInput.trim()}
              >
                {isVerifying ? "Verifying..." : "Verify TOTP"}
              </Button>
            </form>
          )}
        </TabsContent>

        <TabsContent value="otp" className="mt-5 flex flex-col gap-4">
          {otpChallenge ? (
            <>
              <EmojiGrid
                choices={otpChallenge.choices}
                selected={otpSelected}
                onChange={setOtpSelected}
                maxLength={otpChallenge.length}
                disabled={isVerifying}
                autoFocus
              />

              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">
                  Select {otpChallenge.length} emoji
                  {otpChallenge.length === 1 ? "" : "s"}
                </span>
                <button
                  type="button"
                  disabled={otpLoading || isVerifying}
                  onClick={() => {
                    void loadOtpChallenge();
                  }}
                  className="font-medium text-indigo-600 hover:underline disabled:opacity-50 dark:text-indigo-400"
                >
                  Resend sequence
                </button>
              </div>

              <Button
                type="button"
                disabled={isVerifying || otpSelected.length === 0}
                onClick={() => {
                  void handleVerifyOtp();
                }}
              >
                {isVerifying ? "Verifying..." : "Verify OTP"}
              </Button>
            </>
          ) : (
            <div className="text-muted-foreground py-8 text-center text-sm">
              {otpLoading
                ? "Sending your Authmoji sequence..."
                : "Request an Authmoji OTP to begin."}
            </div>
          )}
        </TabsContent>

        <TabsContent value="backup" className="mt-5">
          <form
            onSubmit={(event) => {
              void handleVerifyBackupCode(event);
            }}
            className="flex flex-col gap-4"
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="backup-code">Recovery backup code</Label>
              <Input
                id="backup-code"
                type="text"
                autoComplete="one-time-code"
                placeholder="abcde-12345"
                value={backupCode}
                onChange={(e) => setBackupCode(e.currentTarget.value)}
                className="h-11 font-mono text-base md:text-sm"
              />
            </div>

            <Button type="submit" disabled={isVerifying || !backupCode.trim()}>
              {isVerifying ? "Verifying..." : "Verify backup code"}
            </Button>
          </form>
        </TabsContent>
      </Tabs>

      <div className="mt-5 flex w-72 items-center gap-2">
        <Checkbox
          id="trust-device"
          checked={trustDevice}
          onCheckedChange={(checked) => setTrustDevice(checked === true)}
        />
        <Label
          htmlFor="trust-device"
          className="text-muted-foreground cursor-pointer text-xs font-normal"
        >
          Trust this device for 30 days
        </Label>
      </div>

      {error ? (
        <p
          role="alert"
          className="text-destructive mt-4 w-72 text-center text-sm"
        >
          {error}
        </p>
      ) : null}

      <p className="text-muted-foreground mt-6 text-center text-xs">
        <Link href="/" className="hover:text-foreground underline">
          Back to sign in
        </Link>
      </p>
    </Card>
  );
}

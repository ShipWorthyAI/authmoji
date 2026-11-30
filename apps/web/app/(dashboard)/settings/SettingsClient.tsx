"use client";

import {
  type AuthmojiMethod,
  generateEmojiTOTP,
} from "@authmoji/better-auth/client";
import { Badge } from "@shipworthy/ui/components/badge";
import { Button } from "@shipworthy/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@shipworthy/ui/components/card";
import { Input } from "@shipworthy/ui/components/input";
import { Label } from "@shipworthy/ui/components/label";
import { Skeleton } from "@shipworthy/ui/components/skeleton";
import { toast } from "@shipworthy/ui/components/sonner";
import { cn } from "@shipworthy/ui/lib/utils";
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  ShieldOff,
} from "lucide-react";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";

import { AccountHeader } from "@/components/AccountHeader";
import { EmojiGrid } from "@/components/EmojiGrid";
import { type AccountResponse, useAccount } from "@/hooks/useAccount";
import { useUpdateAccount } from "@/hooks/useUpdateAccount";
import { useUpdateUser } from "@/hooks/useUpdateUser";
import { type UserResponse, useUser } from "@/hooks/useUser";
import { authClient } from "@/lib/auth-client";

const PROTOCOL_REGEX = /^https?:\/\//;

export interface SettingsClientProps {
  secret: string;
}

export function SettingsClient({ secret }: SettingsClientProps) {
  const { account, isLoading: isLoadingAccount } = useAccount();
  const { user, isLoading: isLoadingUser } = useUser();

  return (
    <>
      <AccountHeader title="Settings" />

      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 md:px-8">
        {isLoadingAccount || !account ? (
          <SettingsCardSkeleton titleWidth="w-24" />
        ) : (
          <ProjectSettings account={account} secret={secret} />
        )}

        {isLoadingUser || !user ? (
          <SettingsCardSkeleton titleWidth="w-20" />
        ) : (
          <>
            <UserSettings user={user} />
            <AuthmojiSecuritySettings />
          </>
        )}
      </div>
    </>
  );
}

function SettingsCardSkeleton({ titleWidth }: { titleWidth: "w-20" | "w-24" }) {
  return (
    <Card>
      <CardHeader>
        <Skeleton className={cn("h-6", titleWidth)} />
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-9 w-full" />
        </div>
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-9 w-full" />
        </div>
      </CardContent>
    </Card>
  );
}

interface ProjectFormValues {
  name: string;
  callbackUrl: string;
}

interface ProjectSettingsProps {
  account: AccountResponse;
  secret: string;
}

const ProjectSettings = memo(function ProjectSettings({
  account,
  secret,
}: ProjectSettingsProps) {
  const { register, handleSubmit, reset, formState } =
    useForm<ProjectFormValues>({
      defaultValues: {
        name: account.name,
        callbackUrl: account.callbackUrl ?? "",
      },
    });

  const [isSecretShowing, setIsSecretShowing] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { mutate: updateAccount, isPending: isSubmitting } = useUpdateAccount();

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  const handleCopySecret = async () => {
    try {
      await navigator.clipboard.writeText(secret);
      setCopiedSecret(true);
      toast.success("Secret key copied to clipboard.");
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
      copyTimeoutRef.current = setTimeout(() => {
        setCopiedSecret(false);
      }, 2000);
    } catch {
      toast.error("Failed to copy secret key.");
    }
  };

  const onSubmit = (data: ProjectFormValues) => {
    updateAccount(
      { data, accountId: account.id },
      {
        onSuccess: () => {
          reset(data);
          toast.success("Project settings saved.");
        },
        onError: (error) => {
          toast.error(error.message || "Failed to update project settings.");
        },
      }
    );
  };

  return (
    <section aria-labelledby="project-settings-heading">
      <form onSubmit={(event) => void handleSubmit(onSubmit)(event)}>
        <Card className="overflow-hidden pb-0">
          <CardHeader>
            <CardTitle id="project-settings-heading" className="text-lg">
              Project
            </CardTitle>
          </CardHeader>

          <CardContent className="flex flex-col gap-6">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="project-name">Name</Label>
                <Input id="project-name" type="text" {...register("name")} />
                <p className="text-muted-foreground text-sm">
                  Name displayed on the Authmoji verification page.
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="project-id">Project ID</Label>
                <Input
                  id="project-id"
                  type="text"
                  value={account.id}
                  readOnly
                  className="bg-muted/50 font-mono"
                />
                <p className="text-muted-foreground text-sm">
                  Unique identifier for your project.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="callback-url">Callback URL</Label>
                <div className="flex items-stretch">
                  <span className="border-input bg-muted text-muted-foreground inline-flex items-center rounded-l-md border border-r-0 px-3 text-sm whitespace-nowrap">
                    https://{account.domain.replace(PROTOCOL_REGEX, "")}
                  </span>
                  <Input
                    id="callback-url"
                    type="text"
                    placeholder="/callback"
                    className="rounded-l-none"
                    {...register("callbackUrl")}
                  />
                </div>
                <p className="text-muted-foreground text-sm">
                  The callback URL to send your users to after they&apos;ve
                  verified their phone number.
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="secret-key">Secret Key</Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="secret-key"
                    type={isSecretShowing ? "text" : "password"}
                    value={secret}
                    autoComplete="off"
                    readOnly
                    className="bg-muted/50 font-mono"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={
                      isSecretShowing ? "Hide secret key" : "Show secret key"
                    }
                    onClick={() => setIsSecretShowing((showing) => !showing)}
                  >
                    {isSecretShowing ? (
                      <EyeOff className="size-4" aria-hidden="true" />
                    ) : (
                      <Eye className="size-4" aria-hidden="true" />
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Copy secret key"
                    onClick={() => {
                      void handleCopySecret();
                    }}
                  >
                    {copiedSecret ? (
                      <Check
                        className="size-4 text-emerald-600"
                        aria-hidden="true"
                      />
                    ) : (
                      <Copy className="size-4" aria-hidden="true" />
                    )}
                  </Button>
                </div>
                <p className="text-muted-foreground text-sm">
                  Secret key used to authenticate with the Authmoji API and
                  verify callback tokens.
                </p>
              </div>
            </div>
          </CardContent>

          <CardFooter className="bg-muted/40 justify-end border-t py-4">
            <Button type="submit" disabled={isSubmitting || !formState.isDirty}>
              {isSubmitting ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : null}
              {isSubmitting ? "Saving..." : "Save"}
            </Button>
          </CardFooter>
        </Card>
      </form>
    </section>
  );
});

interface UserFormValues {
  name: string;
  email: string;
  tel: string;
}

interface UserSettingsProps {
  user: UserResponse;
}

const UserSettings = memo(function UserSettings({ user }: UserSettingsProps) {
  const { mutate: updateUser, isPending: isSubmitting } = useUpdateUser(
    user.id
  );
  const { register, handleSubmit, reset, formState } = useForm<UserFormValues>({
    defaultValues: {
      name: user.name ?? "",
      email: user.email ?? "",
      tel: user.tel ?? "",
    },
  });

  const onSubmit = (data: UserFormValues) => {
    updateUser(
      { data, userId: user.id },
      {
        onSuccess: () => {
          reset(data);
          toast.success("Profile settings saved.");
        },
        onError: (error) => {
          toast.error(error.message || "Failed to update profile settings.");
        },
      }
    );
  };

  return (
    <section aria-labelledby="profile-settings-heading">
      <form onSubmit={(event) => void handleSubmit(onSubmit)(event)}>
        <Card className="overflow-hidden pb-0">
          <CardHeader>
            <CardTitle id="profile-settings-heading" className="text-lg">
              Profile
            </CardTitle>
          </CardHeader>

          <CardContent className="flex flex-col gap-6">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="user-name">Name</Label>
                <Input id="user-name" type="text" {...register("name")} />
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="user-email">Email</Label>
                <Input
                  id="user-email"
                  type="email"
                  autoComplete="email"
                  {...register("email")}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="user-tel">Phone Number (for SMS OTP)</Label>
                <Input
                  id="user-tel"
                  type="tel"
                  placeholder="+12015550123"
                  {...register("tel")}
                />
              </div>
            </div>
          </CardContent>

          <CardFooter className="bg-muted/40 justify-end border-t py-4">
            <Button type="submit" disabled={isSubmitting || !formState.isDirty}>
              {isSubmitting ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : null}
              {isSubmitting ? "Saving..." : "Save"}
            </Button>
          </CardFooter>
        </Card>
      </form>
    </section>
  );
});

interface AuthmojiStatusData {
  enabled: boolean;
  methods: AuthmojiMethod[];
  totpVerified: boolean;
  hasBackupCodes: boolean;
}

interface PendingTotpSetup {
  secret: string;
  totpURI: string;
  backupCodes: string[];
  period: number;
  length: number;
  choices: string[];
}

const AuthmojiSecuritySettings = memo(function AuthmojiSecuritySettings() {
  const [status, setStatus] = useState<AuthmojiStatusData | null>(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState(true);
  const [password, setPassword] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  const [pendingTotp, setPendingTotp] = useState<PendingTotpSetup | null>(null);
  const [liveTotpCode, setLiveTotpCode] = useState<string>("");
  const [liveSecondsLeft, setLiveSecondsLeft] = useState<number>(30);
  const [confirmSelected, setConfirmSelected] = useState<string[]>([]);
  const [latestBackupCodes, setLatestBackupCodes] = useState<string[] | null>(
    null
  );

  const refreshStatus = useCallback(async () => {
    setIsLoadingStatus(true);
    try {
      const result = await authClient.authmoji.status();
      if (result.data) {
        setStatus(result.data);
      }
    } finally {
      setIsLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const pendingSecret = pendingTotp?.secret;
  const pendingLength = pendingTotp?.length;
  const pendingPeriod = pendingTotp?.period;

  // Live preview of the current emoji TOTP code during setup so developers can
  // immediately test the tap-grid confirmation flow without an external app.
  useEffect(() => {
    if (!pendingSecret || !pendingLength || !pendingPeriod) {
      return;
    }

    let cancelled = false;
    const syncPreview = async () => {
      const result = await generateEmojiTOTP(pendingSecret, {
        length: pendingLength,
        period: pendingPeriod,
      });
      if (cancelled) {
        return;
      }
      setLiveTotpCode(result.code);
      const secondsLeft = Math.max(
        0,
        Math.ceil((result.expiresAt - Date.now()) / 1000)
      );
      setLiveSecondsLeft(secondsLeft);

      if (secondsLeft === pendingPeriod) {
        const challengeRes = await authClient.authmoji.getTotpChallenge();
        const nextChoices = challengeRes.data?.choices;
        if (!cancelled && nextChoices) {
          setPendingTotp((prev) =>
            prev ? { ...prev, choices: nextChoices } : null
          );
          setConfirmSelected([]);
        }
      }
    };

    void syncPreview();
    const interval = setInterval(() => {
      void syncPreview();
    }, 1000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [pendingSecret, pendingLength, pendingPeriod]);

  const handleEnableOtp = async () => {
    if (!password) {
      toast.error("Enter your current password to enable Authmoji OTP.");
      return;
    }
    setIsBusy(true);
    try {
      const result = await authClient.authmoji.enable({
        password,
        method: "otp",
      });
      if (result.error) {
        toast.error(result.error.message || "Failed to enable Authmoji OTP.");
      } else {
        setPassword("");
        toast.success("Authmoji OTP enabled.");
        await refreshStatus();
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleStartTotpSetup = async () => {
    if (!password) {
      toast.error("Enter your current password to set up Authmoji TOTP.");
      return;
    }
    setIsBusy(true);
    try {
      const result = await authClient.authmoji.enable({
        password,
        method: "totp",
      });
      if (result.error || !result.data || result.data.method !== "totp") {
        toast.error(
          result.error?.message || "Failed to start Authmoji TOTP setup."
        );
        return;
      }

      const challenge = await authClient.authmoji.getTotpChallenge();
      setPendingTotp({
        secret: result.data.secret,
        totpURI: result.data.totpURI,
        backupCodes: result.data.backupCodes,
        period: result.data.period,
        length: result.data.length,
        choices: challenge.data?.choices ?? [],
      });
      setConfirmSelected([]);
      setPassword("");
      toast.success("Confirm your emoji TOTP sequence below to activate.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmTotpSetup = async () => {
    if (!pendingTotp || confirmSelected.length === 0) {
      return;
    }
    setIsBusy(true);
    try {
      const result = await authClient.authmoji.verifyTotp({
        emojis: confirmSelected,
      });
      if (result.error) {
        toast.error(result.error.message || "Incorrect emoji TOTP sequence.");
        setConfirmSelected([]);
        return;
      }

      setLatestBackupCodes(pendingTotp.backupCodes);
      setPendingTotp(null);
      setConfirmSelected([]);
      toast.success("Authmoji TOTP is now active!");
      await refreshStatus();
    } finally {
      setIsBusy(false);
    }
  };

  const handleRegenerateBackupCodes = async () => {
    if (!password) {
      toast.error("Enter your current password to regenerate backup codes.");
      return;
    }
    setIsBusy(true);
    try {
      const result = await authClient.authmoji.generateBackupCodes({
        password,
      });
      if (result.error || !result.data) {
        toast.error(
          result.error?.message || "Failed to regenerate backup codes."
        );
        return;
      }
      setLatestBackupCodes(result.data.backupCodes);
      setPassword("");
      toast.success("Generated fresh recovery backup codes.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleDisable = async () => {
    if (!password) {
      toast.error("Enter your current password to disable Authmoji 2FA.");
      return;
    }
    setIsBusy(true);
    try {
      const result = await authClient.authmoji.disable({ password });
      if (result.error) {
        toast.error(result.error.message || "Failed to disable Authmoji 2FA.");
        return;
      }
      setPendingTotp(null);
      setLatestBackupCodes(null);
      setPassword("");
      toast.success("Authmoji 2FA disabled.");
      await refreshStatus();
    } finally {
      setIsBusy(false);
    }
  };

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied to clipboard.`);
    } catch {
      toast.error(`Failed to copy ${label.toLowerCase()}.`);
    }
  };

  return (
    <section aria-labelledby="authmoji-security-heading">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <CardTitle
              id="authmoji-security-heading"
              className="flex items-center gap-2 text-lg"
            >
              {status?.enabled ? (
                <ShieldCheck
                  className="size-5 text-emerald-600"
                  aria-hidden="true"
                />
              ) : (
                <ShieldOff
                  className="text-muted-foreground size-5"
                  aria-hidden="true"
                />
              )}
              Authmoji Two-Factor Authentication
            </CardTitle>
            <CardDescription>
              Protect your sign-in with emoji OTP and time-based emoji TOTP via{" "}
              <code className="font-mono text-xs">@authmoji/better-auth</code>.
            </CardDescription>
          </div>

          {!isLoadingStatus && status ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant={status.enabled ? "default" : "secondary"}
                className={cn(
                  status.enabled &&
                    "bg-emerald-100 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-300"
                )}
              >
                {status.enabled ? "Enabled" : "Disabled"}
              </Badge>
              {status.methods.map((method) => (
                <Badge key={method} variant="outline" className="uppercase">
                  {method}
                </Badge>
              ))}
            </div>
          ) : null}
        </CardHeader>

        <CardContent className="flex flex-col gap-6">
          <div className="flex max-w-md flex-col gap-2">
            <Label htmlFor="authmoji-password">Current password</Label>
            <Input
              id="authmoji-password"
              type="password"
              autoComplete="current-password"
              placeholder="Required to change 2FA settings"
              value={password}
              onChange={(e) => setPassword(e.currentTarget.value)}
            />
          </div>

          <div className="flex flex-wrap gap-3">
            {!status?.totpVerified ? (
              <Button
                type="button"
                disabled={isBusy || !password}
                onClick={() => {
                  void handleStartTotpSetup();
                }}
              >
                Set up Emoji TOTP
              </Button>
            ) : null}

            {!status?.methods.includes("otp") ? (
              <Button
                type="button"
                variant="outline"
                disabled={isBusy || !password}
                onClick={() => {
                  void handleEnableOtp();
                }}
              >
                Enable Emoji OTP
              </Button>
            ) : null}

            {status?.hasBackupCodes ? (
              <Button
                type="button"
                variant="outline"
                disabled={isBusy || !password}
                onClick={() => {
                  void handleRegenerateBackupCodes();
                }}
              >
                Regenerate Backup Codes
              </Button>
            ) : null}

            {status?.enabled ? (
              <Button
                type="button"
                variant="destructive"
                disabled={isBusy || !password}
                onClick={() => {
                  void handleDisable();
                }}
              >
                Disable Authmoji 2FA
              </Button>
            ) : null}
          </div>

          {pendingTotp ? (
            <div className="bg-muted/40 flex flex-col gap-5 rounded-xl border p-5">
              <div className="flex flex-col gap-1">
                <h3 className="text-sm font-semibold">
                  Confirm your Emoji TOTP setup
                </h3>
                <p className="text-muted-foreground text-sm">
                  Save your secret or URI in an Authmoji authenticator, then tap
                  the current emoji sequence below to activate TOTP.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label>Base32 Secret</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      readOnly
                      value={pendingTotp.secret}
                      className="bg-background font-mono text-xs"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Copy TOTP secret"
                      onClick={() => {
                        void copyText(pendingTotp.secret, "TOTP secret");
                      }}
                    >
                      <Copy className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label>Authmoji URI</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      readOnly
                      value={pendingTotp.totpURI}
                      className="bg-background font-mono text-xs"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Copy Authmoji URI"
                      onClick={() => {
                        void copyText(pendingTotp.totpURI, "Authmoji URI");
                      }}
                    >
                      <Copy className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </div>

              <div className="bg-background flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3">
                <div>
                  <p className="text-muted-foreground text-xs">
                    Current Authmoji TOTP preview
                  </p>
                  <p className="mt-1 text-3xl tracking-widest">
                    {liveTotpCode}
                  </p>
                </div>
                <Badge variant="secondary" className="tabular-nums">
                  {liveSecondsLeft}s remaining
                </Badge>
              </div>

              {pendingTotp.choices.length > 0 ? (
                <div className="flex flex-col items-start gap-4">
                  <EmojiGrid
                    choices={pendingTotp.choices}
                    selected={confirmSelected}
                    onChange={setConfirmSelected}
                    maxLength={pendingTotp.length}
                    disabled={isBusy}
                  />
                  <Button
                    type="button"
                    disabled={
                      isBusy || confirmSelected.length !== pendingTotp.length
                    }
                    onClick={() => {
                      void handleConfirmTotpSetup();
                    }}
                  >
                    {isBusy ? "Activating..." : "Confirm & Activate TOTP"}
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}

          {latestBackupCodes ? (
            <div className="bg-muted/40 flex flex-col gap-3 rounded-xl border p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">
                    Recovery Backup Codes
                  </h3>
                  <p className="text-muted-foreground text-xs">
                    Store these single-use codes in a safe place. They will not
                    be shown again.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    void copyText(latestBackupCodes.join("\n"), "Backup codes");
                  }}
                >
                  <Copy className="mr-1.5 size-3.5" aria-hidden="true" />
                  Copy all
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {latestBackupCodes.map((code) => (
                  <code
                    key={code}
                    className="bg-background rounded-md border px-2.5 py-1.5 text-center font-mono text-xs"
                  >
                    {code}
                  </code>
                ))}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </section>
  );
});

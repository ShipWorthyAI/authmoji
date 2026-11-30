"use client";

import { Button } from "@shipworthy/ui/components/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@shipworthy/ui/components/card";
import { Input } from "@shipworthy/ui/components/input";
import { Label } from "@shipworthy/ui/components/label";
import { Skeleton } from "@shipworthy/ui/components/skeleton";
import { toast } from "@shipworthy/ui/components/sonner";
import { cn } from "@shipworthy/ui/lib/utils";
import { Check, Copy, Eye, EyeOff, Loader2 } from "lucide-react";
import { memo, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";

import { AccountHeader } from "@/components/AccountHeader";
import { useToken } from "@/components/TokenContext";
import { type AccountResponse, useAccount } from "@/hooks/useAccount";
import { useUpdateAccount } from "@/hooks/useUpdateAccount";
import { useUpdateUser } from "@/hooks/useUpdateUser";
import { type UserResponse, useUser } from "@/hooks/useUser";

const PROTOCOL_REGEX = /^https?:\/\//;

export interface SettingsClientProps {
  secret: string;
}

export function SettingsClient({ secret }: SettingsClientProps) {
  const token = useToken();
  const { account, isLoading: isLoadingAccount } = useAccount();
  const { user, isLoading: isLoadingUser } = useUser();

  return (
    <>
      <AccountHeader title="Settings" />

      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 md:px-8">
        {isLoadingAccount || !account ? (
          <SettingsCardSkeleton titleWidth="w-24" />
        ) : (
          <ProjectSettings token={token} account={account} secret={secret} />
        )}

        {isLoadingUser || !user ? (
          <SettingsCardSkeleton titleWidth="w-20" />
        ) : (
          <UserSettings token={token} user={user} />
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
  token: string;
  account: AccountResponse;
  secret: string;
}

const ProjectSettings = memo(function ProjectSettings({
  token,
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
      { data, token, accountId: account.id },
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
}

interface UserSettingsProps {
  token: string;
  user: UserResponse;
}

const UserSettings = memo(function UserSettings({
  token,
  user,
}: UserSettingsProps) {
  const { mutate: updateUser, isPending: isSubmitting } = useUpdateUser(
    user.id
  );
  const { register, handleSubmit, reset, formState } = useForm<UserFormValues>({
    defaultValues: {
      name: user.name ?? "",
      email: user.email ?? "",
    },
  });

  const onSubmit = (data: UserFormValues) => {
    updateUser(
      { data, token, userId: user.id },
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
                <Label htmlFor="user-tel">Phone Number</Label>
                <Input
                  id="user-tel"
                  type="text"
                  value={user.tel}
                  readOnly
                  className="bg-muted/50"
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

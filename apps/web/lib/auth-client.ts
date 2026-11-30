"use client";

import { authmojiClient } from "@authmoji/better-auth/client";
import { stripeClient } from "@better-auth/stripe/client";
import { inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

import type { auth } from "./better-auth";

export const authClient = createAuthClient({
  plugins: [
    inferAdditionalFields<typeof auth>(),
    authmojiClient(),
    stripeClient({ subscription: true }),
  ],
});

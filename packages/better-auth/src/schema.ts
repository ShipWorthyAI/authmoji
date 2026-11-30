import type { BetterAuthPluginDBSchema } from "better-auth/db";

export const authmojiSchema = {
  user: {
    fields: {
      authmojiEnabled: {
        type: "boolean",
        required: false,
        defaultValue: false,
        input: false,
      },
    },
  },
  authmoji: {
    fields: {
      secret: {
        type: "string",
        required: true,
        returned: false,
        index: true,
      },
      backupCodes: {
        type: "string",
        required: true,
        returned: false,
      },
      userId: {
        type: "string",
        required: true,
        returned: false,
        references: {
          model: "user",
          field: "id",
        },
        index: true,
      },
      verified: {
        type: "boolean",
        required: false,
        defaultValue: false,
        input: false,
      },
      lastTotpCounter: {
        type: "number",
        required: false,
        input: false,
        returned: false,
      },
      failedVerificationCount: {
        type: "number",
        required: false,
        defaultValue: 0,
        input: false,
        returned: false,
      },
      lockedUntil: {
        type: "date",
        required: false,
        input: false,
        returned: false,
      },
    },
  },
} satisfies BetterAuthPluginDBSchema;

import type { EmojiSequenceStatus } from "@/db/schema";

export type SequenceId = {
  sequence_id: string;
};

export type GetSequenceParams = SequenceId;

export type GetSequenceResponse = {
  sequence_id: string;
  sequence: string;
  attempts: number;
  attempts_remaining: number;
  tel: string;
  status: EmojiSequenceStatus;
};

export type CreateSequenceParams = {
  tel: string;
};

export type CreateSequenceResponse = GetSequenceResponse;

export type VerifySequenceParams = SequenceId & {
  emojis: string;
};

export type VerifySequenceResponse = {
  callback_url: string;
};

export type ApiError = {
  code: string;
  status: string;
  message: string;
};

export type InvoiceItem = {
  id: string;
  amountDue: number;
  amountPaid: number;
  periodStart: number;
  periodEnd: number;
  status: string | null;
  hostedInvoiceUrl: string | null;
  quantity: number | null;
  description: string | null;
};

export type AccountSummary = {
  id: string;
  name: string;
  domain: string;
  callbackUrl: string | null;
};

export type UserProfile = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  tel: string | null;
  authmojiEnabled: boolean;
};

export type SequenceListItem = {
  id: string;
  tel: string;
  attempts: number;
  status: EmojiSequenceStatus;
  updatedAt: string;
};

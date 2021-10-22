import { Prisma } from '@prisma/client';

import prisma from './prisma';

const accountWithSubscription = Prisma.validator<Prisma.AccountArgs>()({
  include: { Subscription: true },
});

export type AccountWithSubscription = Prisma.AccountGetPayload<typeof accountWithSubscription>;

export const getAccountBySecret = async (secret: string) => {
  try {
    const account = await prisma.account.findUnique({
      where: {
        secret,
      },
      include: {
        Subscription: true,
      },
    });

    return account;
  } catch (error) {
    console.error('getAccountBySecret', error);
    return null;
  }
};

export const getAccountWithSubscription = async (where: Prisma.AccountWhereUniqueInput) => {
  try {
    const account = await prisma.account.findUnique({
      where,
      include: {
        Subscription: true,
      },
    });

    return account;
  } catch (error) {
    console.error('getAccountWithSubscription', error);
    return null;
  }
};

export const getAccountByOwner = async (ownerId: number) => {
  if (!ownerId) return null;

  try {
    const account = await prisma.account.findFirst({
      where: { ownerId },
      include: {
        Subscription: true,
      },
      orderBy: {
        name: 'asc',
      },
    });

    return account;
  } catch (error) {
    console.error('getAccountByOwner', error);
    return null;
  }
};

export function isAccountOverFreeLimit(account: AccountWithSubscription) {
  if (account.stripeCustomerId && account.Subscription?.status !== 'canceled') {
    return false;
  }

  // TODO: should we reset this check every month? Should we flag the account then they're over?
  return account.totalSequences >= Number(process.env.MAX_FREE_SEQUENCES);
}

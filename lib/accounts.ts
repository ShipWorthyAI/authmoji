import { Prisma } from '@prisma/client';

import prisma from './prisma';

const accountWithSubscription = Prisma.validator<Prisma.AccountArgs>()({
  include: { Subscription: true },
});

export type AccountWithSubscription = Prisma.AccountGetPayload<typeof accountWithSubscription>;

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
    });

    return account;
  } catch (error) {
    console.error('getAccountByOwner', error);
    return null;
  }
};

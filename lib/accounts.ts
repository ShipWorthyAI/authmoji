import { Prisma } from '@prisma/client';

import prisma from './prisma';

const accountWithSubscription = Prisma.validator<Prisma.AccountArgs>()({
  include: { Subscription: true },
});

export type AccountWithSubscription = Prisma.AccountGetPayload<typeof accountWithSubscription>;

export const getAccountWithSubscription = (where: Prisma.AccountWhereUniqueInput) => {
  return prisma.account.findUnique({
    where,
    include: {
      Subscription: true,
    },
  });
};

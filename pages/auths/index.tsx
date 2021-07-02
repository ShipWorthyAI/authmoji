import { CheckCircleIcon, ExclamationCircleIcon, MinusCircleIcon } from '@heroicons/react/solid';
import { Account, EmojiSequence, EmojiSequenceStatus } from '@prisma/client';
import classNames from 'clsx';
import { GetServerSidePropsContext } from 'next';
import * as React from 'react';

import DashboardFilter from '../../components/DashboardFilter';
import { Loading } from '../../components/Loading';
import { getLayout } from '../../layouts/SidebarLayout';
import prisma from '../../lib/prisma';

const StatusIconMap: Record<EmojiSequenceStatus, React.FunctionComponent<React.ComponentProps<'svg'>>> = {
  COMPLETED: CheckCircleIcon,
  FAILED: ExclamationCircleIcon,
  PENDING: MinusCircleIcon,
};

export async function getServerSideProps(context: GetServerSidePropsContext) {
  const token = context.req.cookies.authmojiToken;

  if (!token) {
    return {
      redirect: {
        destination: '/',
        permanent: false,
      },
    };
  }

  const res = await fetch(`${process.env.HOST}/api/accounts`, {
    method: 'get',
    headers: { Authorization: `Bearer ${token}` },
  });
  const accounts = await res.json();
  if (!res.ok || !accounts.length) {
    return {
      redirect: {
        destination: '/setup',
        permanent: false,
      },
    };
  }

  const account = accounts[0];

  const emojiSequences = await prisma.emojiSequence.findMany({ where: { accountId: account.id } });

  return {
    props: {
      token,
      account,
      accounts,
      emojiSequences: emojiSequences.map(emojiSequence => ({
        id: emojiSequence.id,
        tel: emojiSequence.tel,
        attempts: emojiSequence.attempts,
        status: emojiSequence.status,
        updatedAt: String(emojiSequence.updatedAt),
      })),
    },
  };
}

export default function Auths({
  account,
  token,
  emojiSequences = [],
}: {
  account: Account;
  token: string;
  emojiSequences: EmojiSequence[];
}) {
  const [currentFilterDays, setCurrentFilterDays] = React.useState(7);

  if (!token || !account) {
    return <Loading />;
  }

  return (
    <>
      <div className="flex items-center px-4 mx-auto mt-8 max-w-7xl sm:px-6 md:px-8">
        <div className="flex-1">
          <h1 className="text-2xl font-semibold text-gray-900">Auths</h1>
          {account.domain && (
            <a href={account.domain} className="text-sm text-gray-500">
              {account.domain}
            </a>
          )}
        </div>
        <DashboardFilter value={currentFilterDays} onChange={setCurrentFilterDays} />
      </div>

      <div className="px-4 py-6 mx-auto max-w-7xl sm:px-6 md:px-8">
        <div className="flex-1 w-full overflow-hidden bg-white rounded-lg shadow-md">
          {emojiSequences.length > 0 ? (
            <div>
              <div className="flex px-6 py-3 text-xs font-medium leading-4 tracking-wider text-gray-500 uppercase border-t border-b border-gray-200 bg-gray-50">
                <div className="flex-1">Phone Number</div>
                <div className="flex-1">Date</div>
                <div className="flex-1">Attempts</div>
                <div className="flex-1">Status</div>
              </div>

              <div>
                {emojiSequences
                  .sort((a, b) => (new Date(a.updatedAt).getTime() < new Date(b.updatedAt).getTime() ? 1 : -1))
                  .slice(0, 10)
                  .map(emojiSequence => {
                    const StatusIcon = StatusIconMap[emojiSequence.status];

                    return (
                      <div key={emojiSequence.id} className="flex items-center px-6 py-3 border-t">
                        <div className="flex-1">
                          <div>{emojiSequence.tel}</div>
                        </div>
                        <div className="flex-1">{new Date(emojiSequence.updatedAt).toLocaleDateString()}</div>
                        <div className="flex-1">{emojiSequence.attempts}</div>
                        <div className="flex-1">
                          <StatusIcon
                            className={classNames('w-6 h-6', {
                              'text-green-500': emojiSequence.status === 'COMPLETED',
                              'text-red-500': emojiSequence.status === 'FAILED',
                              'text-yellow-500': emojiSequence.status === 'PENDING',
                            })}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center flex-1 p-5 text-gray-500">
              <span className="text-sm">
                No auths yet! Learn how to get started{' '}
                <a
                  className="font-medium underline"
                  href="https://docs.authmoji.io/getting-started"
                  target="_blank"
                  rel="noreferrer"
                >
                  here
                </a>
              </span>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

Auths.getLayout = getLayout;

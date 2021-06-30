import { CheckCircleIcon, ExclamationCircleIcon, MinusCircleIcon } from '@heroicons/react/solid';
import { Account, EmojiSequence, EmojiSequenceStatus } from '@prisma/client';
import classNames from 'clsx';
import { GetServerSidePropsContext } from 'next';
import * as React from 'react';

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
        <Dropdown />
      </div>

      <div className="px-4 py-6 mx-auto max-w-7xl sm:px-6 md:px-8">
        <div className="flex-1 w-full bg-white rounded-lg shadow-md">
          <div className="rounded-b-lg">
            {emojiSequences.length > 0 ? (
              <div>
                <div className="flex px-6 py-3 text-xs font-medium leading-4 tracking-wider text-gray-600 uppercase border-b border-gray-200 bg-gray-50">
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
                  No auths found. Learn more about them{' '}
                  <a
                    className="font-medium underline"
                    href="https://docs.authmoji.io/auths"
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
      </div>
    </>
  );
}

const Dropdown = () => {
  return (
    <div aria-expanded="false">
      <button
        className="relative flex items-center px-3 pr-2 overflow-hidden text-sm font-semibold text-center text-gray-800 truncate bg-white rounded-lg hover:bg-gray-100 focus:outline-none focus:shadow-outline-gray md:text-left md:shadow"
        style={{ height: '36px' }}
      >
        Last 7 days
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          height="20"
          className="ml-2 text-gray-600 transform rotate-90"
        >
          <path
            fillRule="evenodd"
            d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
            clipRule="evenodd"
          ></path>
        </svg>
      </button>
    </div>
  );
};

Auths.getLayout = getLayout;

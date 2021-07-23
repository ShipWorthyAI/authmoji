import { CheckCircleIcon, ExclamationCircleIcon, MinusCircleIcon } from '@heroicons/react/solid';
import { EmojiSequenceStatus } from '@prisma/client';
import classNames from 'clsx';
import { GetServerSidePropsContext } from 'next';
import * as React from 'react';

import DashboardFilter from '../../components/DashboardFilter';
import { Loading } from '../../components/Loading';
import { useAccount } from '../../hooks/useAccount';
import { useSequences } from '../../hooks/useSequences';
import { getLayout } from '../../layouts/SidebarLayout';
import { getAccountByOwner } from '../../lib/accounts';
import { verifyTokenCookie } from '../../lib/jwt';

const StatusIconMap: Record<EmojiSequenceStatus, React.FunctionComponent<React.ComponentProps<'svg'>>> = {
  COMPLETED: CheckCircleIcon,
  FAILED: ExclamationCircleIcon,
  PENDING: MinusCircleIcon,
};

export async function getServerSideProps(context: GetServerSidePropsContext) {
  const decodedToken = verifyTokenCookie(context);
  if (!decodedToken) {
    return {
      redirect: {
        destination: '/',
        permanent: false,
      },
    };
  }

  const account = await getAccountByOwner(decodedToken.userId);
  if (!account) {
    return {
      redirect: {
        destination: '/setup',
        permanent: false,
      },
    };
  }

  const token = context.req.cookies.authmojiToken;

  return {
    props: {
      token,
      accountId: account.id,
    },
  };
}

export default function Auths({ accountId, token }: { accountId: string; token: string }) {
  const { account } = useAccount();
  const { emojiSequences } = useSequences(accountId, token);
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
          <div>
            <div className="flex px-6 py-3 text-xs font-medium leading-4 tracking-wider text-gray-500 uppercase border-t border-b border-gray-200 bg-gray-50">
              <div className="flex-1">Phone Number</div>
              <div className="flex-1">Date</div>
              <div className="flex-1">Attempts</div>
              <div className="flex-1">Status</div>
            </div>

            <div>
              {emojiSequences.length > 0 ? (
                emojiSequences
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
                  })
              ) : (
                <div className="flex items-center justify-center flex-1 p-5 text-gray-500">
                  <span className="text-sm">
                    No auths yet! Learn how to get started{' '}
                    <a className="font-medium underline" href="https://authmoji.com" target="_blank" rel="noreferrer">
                      here
                    </a>
                    .
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

Auths.getLayout = getLayout;

import { CheckCircleIcon, ExclamationCircleIcon, ExclamationIcon, MinusCircleIcon } from '@heroicons/react/solid';
import { EmojiSequenceStatus } from '@prisma/client';
import classNames from 'clsx';
import copy from 'copy-to-clipboard';
import { GetServerSidePropsContext } from 'next';
import * as React from 'react';

import { AccountHeader } from '../../components/AccountHeader';
import DashboardFilter from '../../components/DashboardFilter';
import { Loading } from '../../components/Loading';
import { useAccount } from '../../hooks/useAccount';
import { useSequences } from '../../hooks/useSequences';
import { useUser } from '../../hooks/useUser';
import { getLayout } from '../../layouts/SidebarLayout';
import { getAccountByOwner } from '../../lib/accounts';
import { JWT_TOKEN_NAME, verifyTokenCookie } from '../../lib/jwt';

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

  const token = context.req.cookies[JWT_TOKEN_NAME];

  return {
    props: {
      token,
      accountId: account.id,
      secret: account.secret,
    },
  };
}

export default function Dashboard({ accountId, token, secret }: { accountId: string; token: string; secret: string }) {
  const { user } = useUser();
  const { account } = useAccount();
  const { emojiSequences, isLoading: isLoadingSequences } = useSequences(accountId, token);
  const [currentFilterDays, setCurrentFilterDays] = React.useState(7);

  if (!token || !account) {
    return <Loading />;
  }

  const endDate = new Date();
  const endDay = endDate.getDate();
  const startTime = new Date().setDate(endDay - currentFilterDays);
  const lastXDays = [...Array(currentFilterDays)]
    .map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - i);
      return d.getDate();
    })
    .reverse();

  const sequencesInDateFilter = emojiSequences.filter(
    emojiSequence => new Date(emojiSequence.updatedAt).getTime() >= startTime,
  );
  const totalFailedInDateFilter = sequencesInDateFilter.filter(e => e.status === EmojiSequenceStatus.FAILED).length;
  const totalPendingInDateFilter = sequencesInDateFilter.filter(e => e.status === EmojiSequenceStatus.PENDING).length;
  const totalNotCompletedInDateFilter = totalPendingInDateFilter + totalFailedInDateFilter;
  const totalSequencesInDateFilter = sequencesInDateFilter.length;

  const sequencesMappedByDate = sequencesInDateFilter.reduce((groups, emojiSequence) => {
    const date = new Date(emojiSequence.updatedAt).getDate();
    if (!groups[date]) {
      groups[date] = [];
    }
    groups[date].push(emojiSequence);
    return groups;
  }, {});

  const sequencesGroupedByDate = Object.keys(sequencesMappedByDate)
    .map(date => {
      const totalSequences = sequencesMappedByDate[date].length;
      const totalFailedSequences = sequencesMappedByDate[date].filter(
        e => e.status === EmojiSequenceStatus.FAILED,
      ).length;
      const totalPendingSequences = sequencesMappedByDate[date].filter(
        e => e.status === EmojiSequenceStatus.PENDING,
      ).length;

      return {
        date: Number(date),
        emojiSequences: sequencesMappedByDate[date],
        total: totalSequences,
        totalPercent: (totalSequences / totalSequencesInDateFilter) * 100,
        failed: totalFailedSequences,
        failedPercent: (totalFailedSequences / totalNotCompletedInDateFilter) * 100,
        pending: totalPendingSequences,
        pendingPercent: (totalPendingSequences / totalNotCompletedInDateFilter) * 100,
      };
    })
    .sort((a, b) => (a.date > b.date ? 1 : -1));

  return (
    <>
      <AccountHeader title="Dashboard">
        <DashboardFilter value={currentFilterDays} onChange={setCurrentFilterDays} />
      </AccountHeader>

      <div className="px-4 py-6 mx-auto max-w-7xl sm:px-6 md:px-8">
        {!isLoadingSequences && !emojiSequences.length && (
          <div className="mb-5">
            <DashboardCard
              icon={<ExclamationIcon className="w-6 h-6 mr-1 text-yellow-300" />}
              title="Waiting for data..."
            >
              <div className="p-4">
                <div className="text-sm">Get started by sending an Authmoji sequence to yourself:</div>

                <div className="my-3 -mx-4">
                  <pre
                    className="p-4 text-sm bg-gray-200"
                    style={{ fontFamily: 'monospace' }}
                    onClick={e => {
                      const range = document.createRange();
                      const sel = window.getSelection();
                      range.selectNodeContents(e.currentTarget);
                      sel.removeAllRanges();
                      sel.addRange(range);
                    }}
                    onCopy={e => {
                      e.preventDefault();

                      copy(
                        `curl -X POST https://app.authmoji.com/api/sequences \\
  -H 'Authorization: ${secret}' \\
  -H 'Content-Type: application/json' \\
  -d '{ "tel": "${user?.tel}" }'`,
                      );
                    }}
                  >
                    {`curl -X POST https://app.authmoji.com/api/sequences \\
  -H 'Authorization: **********' \\
  -H 'Content-Type: application/json' \\
  -d '{ "tel": "${user?.tel}" }`}
                  </pre>
                </div>

                <div className="text-gray-500">
                  <span className="text-sm">
                    For more information, please see our
                    <a
                      className="ml-1 font-medium underline"
                      href="https://authmoji.com/docs"
                      target="_blank"
                      rel="noreferrer"
                    >
                      documentation
                    </a>
                    .
                  </span>
                </div>
              </div>
            </DashboardCard>
          </div>
        )}

        <div className="container grid flex-wrap grid-cols-1 gap-5 mb-5 sm:grid-cols-2">
          <BarGraphCard title="Auths" total={totalSequencesInDateFilter} percentChange={100} lastXDays={lastXDays}>
            {lastXDays.map(date => {
              const sequenceGroup = sequencesGroupedByDate.find(g => g.date === date) || { totalPercent: 0 };
              return <GraphBar key={date} primary={`${sequenceGroup.totalPercent}%`} primaryColor="indigo-500" />;
            })}
          </BarGraphCard>

          <BarGraphCard
            title="Incomplete"
            total={totalNotCompletedInDateFilter}
            percentChange={0}
            lastXDays={lastXDays}
          >
            {lastXDays.map(date => {
              const sequenceGroup = sequencesGroupedByDate.find(g => g.date === date) || {
                pendingPercent: 0,
                failedPercent: 0,
              };
              return (
                <GraphBar
                  key={date}
                  primary={`${sequenceGroup.pendingPercent}%`}
                  primaryColor="yellow-500"
                  secondary={`${sequenceGroup.failedPercent}%`}
                  secondaryColor="red-500"
                />
              );
            })}
          </BarGraphCard>
        </div>

        <DashboardCard title="Recent Auths">
          <div className="rounded-b-lg">
            <div>
              <div className="flex px-6 py-3 text-xs font-medium leading-4 tracking-wider text-gray-500 uppercase border-b border-gray-200 bg-gray-50">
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
                  <div className="flex items-center flex-1 p-5 text-gray-500">
                    <span className="text-sm">
                      No auths yet! Learn how to get started{' '}
                      <a
                        className="font-medium underline"
                        href="https://authmoji.com/docs"
                        target="_blank"
                        rel="noreferrer"
                      >
                        here
                      </a>
                      .
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </DashboardCard>
      </div>
    </>
  );
}

const GraphBar = ({
  primary,
  primaryColor,
  secondary,
  secondaryColor,
}: {
  primary: string;
  primaryColor: string;
  secondary?: string;
  secondaryColor?: string;
}) => {
  return (
    <div
      className={`flex flex-col items-end w-5 mx-1 rounded-t bg-${!secondary && primaryColor}`}
      style={{ height: primary }}
    >
      {secondary && (
        <>
          <div
            className={`w-5 bg-${secondaryColor}`}
            style={{
              height: secondary,
            }}
          />

          <div className={`flex-1 w-5 bg-${primaryColor}`} />
        </>
      )}
    </div>
  );
};

const BarGraphCard: React.FC<{ title: string; total?: number; percentChange?: number; lastXDays: number[] }> = ({
  title,
  total,
  percentChange,
  lastXDays,
  children,
}) => {
  return (
    <DashboardCard title={title} total={total} percentChange={percentChange}>
      <div className="h-56 p-8">
        <div className="flex items-end justify-around h-full pb-4 border-b">{children}</div>

        <div className="flex justify-around">
          {lastXDays.map(date => {
            return (
              <div key={date} className="w-5 mx-1 text-center">
                {date}
              </div>
            );
          })}
        </div>
      </div>
    </DashboardCard>
  );
};

const DashboardCard: React.FC<{ title?: string; total?: number; percentChange?: number; icon?: any }> = ({
  icon,
  title,
  total,
  // percentChange,
  children,
}) => {
  return (
    <div className="flex-1 w-full bg-white rounded-lg shadow-md">
      {title && (
        <div className="relative flex items-center px-4 py-5 border-b border-gray-200 sm:px-6">
          <h3 className="flex items-center flex-1 text-lg font-medium leading-6 text-gray-900">
            {icon} {title}
          </h3>
          {typeof total === 'number' ? (
            <div>
              <div className="flex flex-row items-start">
                <div className="text-4xl font-extrabold leading-none text-gray-700">{total}</div>
                {/* <div
                className={classNames('ml-1 text-sm font-bold', {
                  'text-gray-500': percentChange === 0,
                  'text-red-500': percentChange < 0,
                  'text-green-500': percentChange > 0,
                })}
              >
                <span className="font-bold"></span>
                {percentChange === 0 ? '' : percentChange > 0 ? '+' : '-'}
                {percentChange}%
              </div> */}
              </div>
            </div>
          ) : null}
        </div>
      )}
      {children}
    </div>
  );
};

Dashboard.getLayout = getLayout;

import { Transition } from '@headlessui/react';
import { CheckCircleIcon, ExclamationCircleIcon, MinusCircleIcon } from '@heroicons/react/solid';
import { Account, EmojiSequence, EmojiSequenceStatus } from '@prisma/client';
import classNames from 'clsx';
import { GetServerSidePropsContext } from 'next';
import * as React from 'react';
import { Fragment, useState } from 'react';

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

function SuccessDialog() {
  let [isOpen, setIsOpen] = useState(false);

  React.useEffect(() => {
    setTimeout(() => {
      setIsOpen(true);
    }, 1000);
  });

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <div className="fixed inset-0 z-10 overflow-y-auto" style={{ background: 'rgba(0,0,0,0.8)' }}>
        <div className="min-h-screen px-4 text-center">
          <span className="inline-block h-screen align-middle" aria-hidden="true">
            &#8203;
          </span>

          <Transition.Child
            as={Fragment}
            enter="ease-out duration-300"
            enterFrom="opacity-0 scale-95"
            enterTo="opacity-100 scale-100"
            leave="ease-in duration-200"
            leaveFrom="opacity-100 scale-100"
            leaveTo="opacity-0 scale-95"
          >
            <div className="inline-block w-full max-w-md p-6 my-8 overflow-hidden text-left align-middle transition-all transform bg-white shadow-xl rounded-2xl">
              <h3 className="text-xl font-medium leading-6 text-gray-900">Thanks for signing up for the beta!</h3>
              <div className="mt-2 text-sm">
                <p className="text-gray-500">
                  We will reach out to you when the beta is ready. Follow us on Twitter to stay in the action!
                </p>

                <a
                  className="flex items-center mt-4"
                  href="https://twitter.com/authmoji"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <svg
                    className="mr-1"
                    version="1.1"
                    id="Layer_1"
                    x="0px"
                    y="0px"
                    width="25px"
                    height="25px"
                    viewBox="0 0 48 48"
                    enableBackground="new 0 0 48 48"
                  >
                    <desc>Twitter</desc>
                    <path d="M47.762,24c0,13.121-10.639,23.76-23.761,23.76S0.24,37.121,0.24,24c0-13.124,10.639-23.76,23.761-23.76 S47.762,10.876,47.762,24 M38.031,12.375c-1.177,0.7-2.481,1.208-3.87,1.481c-1.11-1.186-2.694-1.926-4.455-1.926 c-3.364,0-6.093,2.729-6.093,6.095c0,0.478,0.054,0.941,0.156,1.388c-5.063-0.255-9.554-2.68-12.559-6.367 c-0.524,0.898-0.825,1.947-0.825,3.064c0,2.113,1.076,3.978,2.711,5.07c-0.998-0.031-1.939-0.306-2.761-0.762v0.077 c0,2.951,2.1,5.414,4.889,5.975c-0.512,0.14-1.05,0.215-1.606,0.215c-0.393,0-0.775-0.039-1.146-0.109 c0.777,2.42,3.026,4.182,5.692,4.232c-2.086,1.634-4.712,2.607-7.567,2.607c-0.492,0-0.977-0.027-1.453-0.084 c2.696,1.729,5.899,2.736,9.34,2.736c11.209,0,17.337-9.283,17.337-17.337c0-0.263-0.004-0.527-0.017-0.789 c1.19-0.858,2.224-1.932,3.039-3.152c-1.091,0.485-2.266,0.811-3.498,0.958C36.609,14.994,37.576,13.8,38.031,12.375"></path>
                  </svg>{' '}
                  @authmoji
                </a>
              </div>
            </div>
          </Transition.Child>
        </div>
      </div>
    </Transition>
  );
}

export default function Dashboard({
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

  const currentFilterDays = 7;
  const endDate = new Date().getDate();
  const startDate = endDate - currentFilterDays;
  const lastXDays = [...Array(currentFilterDays)].map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - i);
    return d.getDate();
  });

  const sequencesInDateFilter = emojiSequences.filter(
    emojiSequence => new Date(emojiSequence.updatedAt).getDate() >= startDate,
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
      const totalFailedSequences = sequencesMappedByDate[date].filter(e => e.status === EmojiSequenceStatus.FAILED)
        .length;
      const totalPendingSequences = sequencesMappedByDate[date].filter(e => e.status === EmojiSequenceStatus.PENDING)
        .length;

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
    .filter(sequenceGroup => sequenceGroup.date >= startDate && sequenceGroup.date <= endDate)
    .sort((a, b) => (a.date > b.date ? 1 : -1));

  return (
    <>
      <div className="flex items-center px-4 mx-auto mt-8 max-w-7xl sm:px-6 md:px-8">
        <div className="flex-1">
          <h1 className="text-2xl font-semibold text-gray-900">Dashboard</h1>
          {account.domain && (
            <a href={account.domain} className="text-sm text-gray-500">
              {account.domain}
            </a>
          )}
        </div>
        <Dropdown />
      </div>

      <div className="px-4 py-6 mx-auto max-w-7xl sm:px-6 md:px-8">
        <div className="container grid flex-wrap grid-cols-1 gap-5 mb-5 sm:grid-cols-2">
          <BarGraphCard title="Auths" total={totalSequencesInDateFilter} percentChange={100} lastXDays={lastXDays}>
            {lastXDays.map(date => {
              const sequenceGroup = sequencesGroupedByDate.find(g => g.date === date) || { totalPercent: 0 };
              return <GraphBar key={date} primary={`${sequenceGroup.totalPercent}%`} primaryColor="#3645F5" />;
            })}
          </BarGraphCard>

          <BarGraphCard
            title="Pending / Failed"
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
                  primaryColor="#F8D657"
                  secondary={`${sequenceGroup.failedPercent}%`}
                  secondaryColor="#ED7C7C"
                />
              );
            })}
          </BarGraphCard>
        </div>

        <DashboardCard title="Recent Auths">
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
        </DashboardCard>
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
      className="flex flex-col items-end w-5 mx-1 rounded-t"
      style={{ height: primary, backgroundColor: !secondary && primaryColor }}
    >
      {secondary && (
        <>
          <div
            className="w-5"
            style={{
              height: secondary,
              backgroundColor: secondaryColor,
            }}
          />

          <div
            className="flex-1 w-5"
            style={{
              backgroundColor: primaryColor,
            }}
          />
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
          {lastXDays.reverse().map(date => {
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

const DashboardCard: React.FC<{ title: string; total?: number; percentChange?: number }> = ({
  title,
  total,
  percentChange,
  children,
}) => {
  return (
    <div className="flex-1 w-full bg-white rounded-lg shadow-md">
      <div className="relative flex items-center px-4 py-5 border-b border-gray-200 sm:px-6">
        <h3 className="flex-1 text-lg font-medium leading-6 text-gray-900">{title}</h3>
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
      {children}
    </div>
  );
};

Dashboard.getLayout = getLayout;

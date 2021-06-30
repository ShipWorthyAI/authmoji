import { GetServerSidePropsContext } from 'next';
import * as React from 'react';

import { Loading } from '../../components/Loading';
import { getLayout } from '../../layouts/SidebarLayout';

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

  return {
    props: {
      token,
      account,
      accounts,
    },
  };
}
export default function Settings({ token, account }) {
  if (!token || !account) {
    return <Loading />;
  }

  return (
    <>
      <div className="flex items-center px-4 mx-auto mt-8 max-w-7xl sm:px-6 md:px-8">
        <div className="flex-1">
          <h1 className="text-2xl font-semibold text-gray-900">Settings</h1>
          {account.domain && (
            <a href={account.domain} className="text-sm text-gray-500">
              {account.domain}
            </a>
          )}
        </div>
      </div>
    </>
  );
}

Settings.getLayout = getLayout;

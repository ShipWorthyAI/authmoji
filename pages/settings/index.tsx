import { EyeIcon, EyeOffIcon } from '@heroicons/react/outline';
import { Account } from '@prisma/client';
import classNames from 'clsx';
import { GetServerSidePropsContext } from 'next';
import * as React from 'react';
import { useForm } from 'react-hook-form';

import { Loading } from '../../components/Loading';
import { getLayout } from '../../layouts/SidebarLayout';
import { verifyToken } from '../../lib/jwt';
import prisma from '../../lib/prisma';
import { getURL } from '../../lib/url';

export async function getServerSideProps(context: GetServerSidePropsContext) {
  const token = context.req.cookies.authmojiToken;
  const decodedToken = verifyToken(token);

  if (!token || !decodedToken) {
    return {
      redirect: {
        destination: '/',
        permanent: false,
      },
    };
  }

  const res = await fetch(`${getURL()}/api/accounts`, {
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

  const accountSecret = await prisma.account.findUnique({ where: { id: account.id } });
  const user = await prisma.user.findUnique({ where: { id: decodedToken.userId } });
  if (!user) {
    return {
      redirect: {
        destination: '/',
        permanent: false,
      },
    };
  }

  return {
    props: {
      token,
      secret: accountSecret.secret,
      account,
      accounts,
      user: {
        id: user.id,
        name: user.name || '',
        email: user.email || '',
      },
    },
  };
}
export default function Settings({ token, account, secret, user }) {
  if (!token || !account) {
    return <Loading />;
  }

  return (
    <>
      <div className="flex items-center px-4 mx-auto mt-8 max-w-7xl sm:px-6 md:px-8">
        <div className="flex-1">
          <h1 className="text-2xl font-semibold text-gray-900 select-none">Settings</h1>
          {account.domain && (
            <a href={account.domain} className="text-sm text-gray-500">
              {account.domain}
            </a>
          )}
        </div>
      </div>

      <div className="px-4 py-6 mx-auto space-y-6 max-w-7xl sm:px-6 md:px-8">
        <ProjectSettings token={token} account={account} secret={secret} />

        <UserSettings token={token} user={user} />
      </div>
    </>
  );
}

function ProjectSettings({ token, account, secret }: { token: string; account: Account; secret: string }) {
  const { register, handleSubmit, formState } = useForm();

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isSecretShowing, setIsSecretShowing] = React.useState(false);

  const onSubmit = async data => {
    setIsSubmitting(true);

    try {
      await fetch(`/api/accounts/${account.id}`, {
        method: 'put',
        body: JSON.stringify(data),
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${token}`,
        },
      });

      // TODO: Handle success message
    } catch (error) {
      console.log('Network error', error);
    }

    setIsSubmitting(false);
  };

  return (
    <section aria-labelledby="project_settings_heading">
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="shadow sm:rounded-md sm:overflow-hidden">
          <div className="px-4 py-6 bg-white sm:p-6">
            <div>
              <h2 id="project_settings_heading" className="text-lg font-medium leading-6 text-gray-900 select-none">
                Project
              </h2>
            </div>

            <div className="grid grid-cols-4 gap-6 mt-6">
              <div className="col-span-4 sm:col-span-2">
                <label htmlFor="name" className="block text-sm font-medium text-gray-700 select-none">
                  Company name
                </label>
                <input
                  {...register('name')}
                  type="text"
                  className="block w-full px-3 py-2 mt-1 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  defaultValue={account.name}
                />
              </div>

              <div className="col-span-4 sm:col-span-2">
                <label htmlFor="secret" className="block text-sm font-medium text-gray-700 select-none">
                  Secret Key
                </label>

                <div className="flex mt-1 rounded-md shadow-sm">
                  <div className="relative flex items-stretch flex-grow focus-within:z-10">
                    <input
                      type={isSecretShowing ? 'text' : 'password'}
                      name="secret"
                      id="secret"
                      autoComplete="secret"
                      className="block w-full px-3 py-2 border border-gray-300 rounded-none shadow-sm rounded-l-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      defaultValue={secret}
                      readOnly
                    />
                  </div>

                  <button
                    className="relative inline-flex items-center px-4 py-2 -ml-px space-x-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-r-md bg-gray-50 hover:bg-gray-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                    onClick={e => {
                      e.preventDefault();
                      setIsSecretShowing(!isSecretShowing);
                    }}
                  >
                    {isSecretShowing ? (
                      <EyeOffIcon className="w-5 h-5 text-gray-400" />
                    ) : (
                      <EyeIcon className="w-5 h-5 text-gray-400" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-6 mt-6">
              <div className="col-span-4 sm:col-span-2">
                <label htmlFor="domain" className="block text-sm font-medium text-gray-700 select-none">
                  Website domain
                </label>
                <input
                  type="text"
                  {...register('domain')}
                  className="block w-full px-3 py-2 mt-1 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  defaultValue={account.domain}
                />
              </div>

              <div className="col-span-4 sm:col-span-2">
                <label htmlFor="callbackUrl" className="block text-sm font-medium text-gray-700 select-none">
                  Callback URL
                </label>
                <input
                  type="text"
                  {...register('callbackUrl')}
                  className="block w-full px-3 py-2 mt-1 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  defaultValue={account.callbackUrl}
                />
              </div>
            </div>
          </div>

          <div className="px-4 py-3 text-right bg-gray-50 sm:px-6">
            <button
              type="submit"
              className={classNames(
                'inline-flex justify-center px-4 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-md shadow-sm hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 select-none',
                {
                  'cursor-pointer': formState.isDirty,
                  'cursor-not-allowed': !formState.isDirty,
                },
              )}
              disabled={isSubmitting || !formState.isDirty}
            >
              {isSubmitting ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}

function UserSettings({ token, user }: { token: string; user: { id: string; name: string; email: string } }) {
  const { register, handleSubmit, formState } = useForm();

  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const onSubmit = async data => {
    setIsSubmitting(true);

    try {
      await fetch(`/api/users/${user.id}`, {
        method: 'put',
        body: JSON.stringify(data),
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${token}`,
        },
      });

      // TODO: Handle success message
    } catch (error) {
      console.log('Network error', error);
    }

    setIsSubmitting(false);
  };

  return (
    <section aria-labelledby="account_settings_heading">
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="shadow sm:rounded-md sm:overflow-hidden">
          <div className="px-4 py-6 bg-white sm:p-6">
            <div>
              <h2 id="account_settings_heading" className="text-lg font-medium leading-6 text-gray-900 select-none">
                Profile
              </h2>
            </div>

            <div className="grid grid-cols-4 gap-6 mt-6">
              <div className="col-span-4 sm:col-span-2">
                <label htmlFor="name" className="block text-sm font-medium text-gray-700 select-none">
                  Name
                </label>
                <input
                  type="text"
                  {...register('name')}
                  className="block w-full px-3 py-2 mt-1 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  defaultValue={user.name}
                />
              </div>

              <div className="col-span-4 sm:col-span-2">
                <label htmlFor="email" className="block text-sm font-medium text-gray-700 select-none">
                  Email
                </label>
                <input
                  type="email"
                  {...register('email')}
                  autoComplete="email"
                  className="block w-full px-3 py-2 mt-1 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  defaultValue={user.email}
                />
              </div>
            </div>
          </div>

          <div className="px-4 py-3 text-right bg-gray-50 sm:px-6">
            <button
              type="submit"
              className={classNames(
                'inline-flex justify-center px-4 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-md shadow-sm hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 select-none',
                {
                  'cursor-pointer': formState.isDirty,
                  'cursor-not-allowed': !formState.isDirty,
                },
              )}
              disabled={isSubmitting || !formState.isDirty}
            >
              {isSubmitting ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}

Settings.getLayout = getLayout;

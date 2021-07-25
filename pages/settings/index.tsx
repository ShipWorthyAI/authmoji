import { EyeIcon, EyeOffIcon } from '@heroicons/react/outline';
import classNames from 'clsx';
import { GetServerSidePropsContext } from 'next';
import * as React from 'react';
import { useForm } from 'react-hook-form';

import { AccountHeader } from '../../components/AccountHeader';
import { Loading } from '../../components/Loading';
import { AccountResponse, useAccount } from '../../hooks/useAccount';
import { useUpdateAccount } from '../../hooks/useUpdateAccount';
import { useUpdateUser } from '../../hooks/useUpdateUser';
import { useUser } from '../../hooks/useUser';
import { getLayout } from '../../layouts/SidebarLayout';
import { getAccountByOwner } from '../../lib/accounts';
import { verifyTokenCookie } from '../../lib/jwt';
import prisma from '../../lib/prisma';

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

  const accountSecret = await prisma.account.findUnique({ where: { id: account.id } });

  return {
    props: {
      token,
      secret: accountSecret.secret,
      accountId: account.id,
    },
  };
}
export default function Settings({ token, secret }: { token: string; secret: string }) {
  const { account } = useAccount();
  if (!token || !account) {
    return <Loading />;
  }

  return (
    <>
      <AccountHeader title="Settings" />

      <div className="px-4 py-6 mx-auto space-y-6 max-w-7xl sm:px-6 md:px-8">
        <ProjectSettings token={token} account={account} secret={secret} />

        <UserSettings token={token} />
      </div>
    </>
  );
}

function ProjectSettings({ token, account, secret }: { token: string; account: AccountResponse; secret: string }) {
  const { register, handleSubmit, formState } = useForm();

  const [isSecretShowing, setIsSecretShowing] = React.useState(false);
  const { mutate: updateAccount, isLoading: isSubmitting } = useUpdateAccount();

  const onSubmit = data => updateAccount({ data, token, accountId: account.id });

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
                  Name
                </label>
                <input
                  {...register('name')}
                  type="text"
                  className="block w-full px-3 py-2 mt-1 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  defaultValue={account.name}
                />

                <p className="mt-2 text-sm text-gray-500" id="callback-url-description">
                  Name displayed on the Authmoji verification page.
                </p>
              </div>

              <div className="col-span-4 sm:col-span-2">
                <label htmlFor="secret" className="block text-sm font-medium text-gray-700 select-none">
                  Project ID
                </label>

                <div className="flex mt-1 rounded-md shadow-sm">
                  <div className="relative flex items-stretch flex-grow focus-within:z-10">
                    <input
                      type="text"
                      name="id"
                      id="id"
                      className="block w-full px-3 py-2 border border-gray-300 rounded-none shadow-sm rounded-l-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      defaultValue={account.id}
                      readOnly
                    />
                  </div>
                </div>

                <p className="mt-2 text-sm text-gray-500" id="callback-url-description">
                  Unique identifier for your project.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-6 mt-6">
              <div className="col-span-4 sm:col-span-2">
                <div>
                  <label htmlFor="callbackUrl" className="block text-sm font-medium text-gray-700">
                    Callback URL
                  </label>
                  <div className="flex mt-1 rounded-md shadow-sm">
                    <span className="inline-flex items-center px-3 text-gray-500 border border-r-0 border-gray-300 rounded-l-md bg-gray-50 sm:text-sm">
                      https://{account.domain}
                    </span>
                    <input
                      type="text"
                      {...register('callbackUrl')}
                      className="flex-1 block w-full min-w-0 px-3 py-2 border-gray-300 rounded-none rounded-r-md focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      defaultValue={account.callbackUrl}
                      placeholder="/callback"
                    />
                  </div>
                  <p className="mt-2 text-sm text-gray-500" id="callback-url-description">
                    The callback URL to send your users to after they've verified their phone number.
                  </p>
                </div>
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

                <p className="mt-2 text-sm text-gray-500" id="callback-url-description">
                  Secret key used to autenticate with the Authmoji API and verify callback tokens.
                </p>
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

function UserSettings({ token }: { token: string }) {
  const { user } = useUser();
  const { mutate: updateUser, isLoading: isSubmitting } = useUpdateUser(user?.id);
  const { register, handleSubmit, formState } = useForm();

  const onSubmit = data => updateUser({ data, token, userId: user.id });

  if (!user) {
    return <Loading />;
  }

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

            <div className="grid grid-cols-4 gap-6 mt-6">
              <div className="col-span-4 sm:col-span-2">
                <label htmlFor="name" className="block text-sm font-medium text-gray-700 select-none">
                  Phone Number
                </label>
                <input
                  type="text"
                  readOnly
                  className="block w-full px-3 py-2 mt-1 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  value={user.tel}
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

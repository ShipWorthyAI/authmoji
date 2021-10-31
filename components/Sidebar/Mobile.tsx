import { Dialog, Transition } from '@headlessui/react';
import {
  BookOpenIcon,
  CogIcon,
  CreditCardIcon,
  HomeIcon,
  LightBulbIcon,
  SupportIcon,
  UsersIcon,
  XIcon,
} from '@heroicons/react/outline';
import { LogoutIcon } from '@heroicons/react/solid';
import Link from 'next/link';
import { useRouter } from 'next/router';
import React, { Fragment } from 'react';

import { useUser } from '../../hooks/useUser';
import AccountSelect from '../AccountSelect';

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: HomeIcon },
  { name: 'Auths', href: '/auths', icon: UsersIcon },
  { name: 'Billing', href: '/billing', icon: CreditCardIcon },
  { name: 'Settings', href: '/settings', icon: CogIcon },
];

function classNames(...classes) {
  return classes.filter(Boolean).join(' ');
}

export function MobileSidebar({
  sidebarOpen,
  setSidebarOpen,
}: {
  sidebarOpen: boolean;
  setSidebarOpen: (sidebarOpen: boolean) => void;
}) {
  const router = useRouter();

  return (
    <Transition.Root show={sidebarOpen} as={Fragment}>
      <Dialog as="div" static className="fixed inset-0 z-40 flex md:hidden" open={sidebarOpen} onClose={setSidebarOpen}>
        <Transition.Child
          as={Fragment}
          enter="transition-opacity ease-linear duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="transition-opacity ease-linear duration-300"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <Dialog.Overlay className="fixed inset-0 bg-gray-600 bg-opacity-75" />
        </Transition.Child>
        <Transition.Child
          as={Fragment}
          enter="transition ease-in-out duration-300 transform"
          enterFrom="-translate-x-full"
          enterTo="translate-x-0"
          leave="transition ease-in-out duration-300 transform"
          leaveFrom="translate-x-0"
          leaveTo="-translate-x-full"
        >
          <div className="relative flex flex-col flex-1 w-full max-w-xs bg-white">
            <Transition.Child
              as={Fragment}
              enter="ease-in-out duration-300"
              enterFrom="opacity-0"
              enterTo="opacity-100"
              leave="ease-in-out duration-300"
              leaveFrom="opacity-100"
              leaveTo="opacity-0"
            >
              <div className="absolute top-0 right-0 pt-2 -mr-12">
                <button
                  className="flex items-center justify-center w-10 h-10 ml-1 rounded-full focus:outline-none focus:ring-2 focus:ring-inset focus:ring-white"
                  onClick={() => setSidebarOpen(false)}
                >
                  <span className="sr-only">Close sidebar</span>
                  <XIcon className="w-6 h-6 text-white" aria-hidden="true" />
                </button>
              </div>
            </Transition.Child>

            <div className="flex flex-col flex-1 h-0 pt-5 pb-4 overflow-y-auto">
              <div className="flex items-center flex-shrink-0 px-4">
                <img
                  className="w-auto h-8"
                  src="https://static.tildacdn.com/tild3635-3330-4766-b939-336635666338/Authmoji.svg"
                  alt="Authmoji"
                ></img>
              </div>

              <nav className="flex-1 px-2 mt-5 space-y-1">
                <div className="mb-5">
                  <AccountSelect />
                </div>

                {navigation.map(item => (
                  <Link key={item.name} href={item.href}>
                    <a
                      key={item.name}
                      href={item.href}
                      className={classNames(
                        item.href === router.asPath
                          ? 'bg-gray-100 text-gray-900'
                          : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900',
                        'group flex items-center px-2 py-2 text-base font-medium rounded-md',
                      )}
                      onClick={() => setSidebarOpen(false)}
                    >
                      <item.icon
                        className={classNames(
                          item.href === router.asPath ? 'text-gray-500' : 'text-gray-400 group-hover:text-gray-500',
                          'mr-4 flex-shrink-0 h-6 w-6',
                        )}
                        aria-hidden="true"
                      />
                      {item.name}
                    </a>
                  </Link>
                ))}
              </nav>

              <div className="px-2 py-1 space-y-1">
                <a
                  href="mailto:feedback@authmoji.com"
                  className={classNames(
                    'text-gray-600 hover:bg-gray-50 hover:text-gray-900',
                    'group flex items-center px-2 py-2 text-base font-medium rounded-md',
                  )}
                >
                  <LightBulbIcon
                    className={classNames('text-gray-400 group-hover:text-gray-500', 'mr-4 flex-shrink-0 h-6 w-6')}
                    aria-hidden="true"
                  />
                  Feedback
                </a>

                <a
                  href="mailto:support@authmoji.com"
                  className={classNames(
                    'text-gray-600 hover:bg-gray-50 hover:text-gray-900',
                    'group flex items-center px-2 py-2 text-base font-medium rounded-md',
                  )}
                >
                  <SupportIcon
                    className={classNames('text-gray-400 group-hover:text-gray-500', 'mr-4 flex-shrink-0 h-6 w-6')}
                    aria-hidden="true"
                  />
                  Support
                </a>

                <a
                  href="https://docs.authmoji.com"
                  className={classNames(
                    'text-gray-600 hover:bg-gray-50 hover:text-gray-900',
                    'group flex items-center px-2 py-2 text-base font-medium rounded-md',
                  )}
                  target="_blank"
                  rel="noreferrer"
                >
                  <BookOpenIcon
                    className={classNames('text-gray-400 group-hover:text-gray-500', 'mr-4 flex-shrink-0 h-6 w-6')}
                    aria-hidden="true"
                  />
                  Documentation
                </a>
              </div>
            </div>

            <div className="flex-shrink-0 border-t border-gray-200">
              <UserInfo />
            </div>
          </div>
        </Transition.Child>
        <div className="flex-shrink-0 w-14"></div>
      </Dialog>
    </Transition.Root>
  );
}

function UserInfo() {
  const { user, isLoading } = useUser();

  if (isLoading) {
    return null;
  }

  return (
    <div className="flex items-center p-4 text-left">
      <div className="text-2xl">😄</div>
      <div className="flex-1 ml-3 overflow-hidden">
        <p className="text-sm font-medium text-gray-700 truncate group-hover:text-gray-900">
          {user.name || user.email}
        </p>

        {user.name && (
          <p className="text-xs font-medium text-gray-400 truncate group-hover:text-gray-700">{user.email}</p>
        )}
      </div>

      <Link href="/logout">
        <a href="/logout">
          <LogoutIcon className="w-5 h-5 text-gray-400" />
        </a>
      </Link>
    </div>
  );
}

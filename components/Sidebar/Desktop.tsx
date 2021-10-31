import { Menu, Transition } from '@headlessui/react';
import { ChevronRightIcon, CogIcon, CreditCardIcon, HomeIcon, UsersIcon } from '@heroicons/react/solid';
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

export const DesktopSidebar = () => {
  const router = useRouter();

  return (
    <div className="hidden md:flex md:flex-shrink-0">
      <div className="flex flex-col w-64">
        <div className="flex flex-col flex-1 h-0 bg-white border-r border-gray-200">
          <div className="flex flex-col flex-1 pt-5 pb-4 overflow-y-auto">
            <div className="flex items-center flex-shrink-0 px-4">
              <img
                className="w-auto h-8"
                src="https://static.tildacdn.com/tild3635-3330-4766-b939-336635666338/Authmoji.svg"
                alt="Authmoji"
              ></img>
            </div>

            <nav className="flex-1 px-2 mt-5 space-y-1 bg-white">
              <div className="mb-5">
                <AccountSelect />
              </div>

              {navigation.map(item => (
                <Link key={item.name} href={item.href}>
                  <a
                    href={item.href}
                    className={classNames(
                      item.href === router.asPath
                        ? 'bg-gray-100 text-gray-900'
                        : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900',
                      'group flex items-center px-4 py-2 text-sm font-medium rounded-md',
                    )}
                  >
                    <item.icon
                      className={classNames(
                        item.href === router.asPath ? 'text-gray-500' : 'text-gray-400 group-hover:text-gray-500',
                        'mr-3 flex-shrink-0 h-5 w-5',
                      )}
                      aria-hidden="true"
                    />
                    {item.name}
                  </a>
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex flex-shrink-0 border-t border-gray-200">
            <UserMenu />
          </div>
        </div>
      </div>
    </div>
  );
};

function UserMenu() {
  const { user, isLoading } = useUser();

  if (isLoading) {
    return null;
  }

  return (
    <Menu as="div" className="relative w-full">
      {({ open }) => (
        <>
          <Menu.Button className="w-full">
            <div className="flex items-center p-4 text-left group">
              <div className="text-2xl">😄</div>
              <div className="flex-1 ml-3 overflow-hidden">
                <p className="text-sm font-medium text-gray-700 truncate group-hover:text-gray-900">
                  {user.name || user.email}
                </p>

                {user.name && (
                  <p className="text-xs font-medium text-gray-500 truncate group-hover:text-gray-700">{user.email}</p>
                )}
              </div>

              <ChevronRightIcon className="w-5 h-5 ml-2 text-gray-500 group-hover:text-gray-700" />
            </div>
          </Menu.Button>

          <Transition
            show={open}
            as={Fragment}
            enter="transition ease-out duration-100"
            enterFrom="transform opacity-0 scale-95"
            enterTo="transform opacity-100 scale-100"
            leave="transition ease-in duration-75"
            leaveFrom="transform opacity-100 scale-100"
            leaveTo="transform opacity-0 scale-95"
          >
            <Menu.Items
              static
              className="absolute z-50 w-56 mt-2 origin-bottom bg-white divide-y divide-gray-100 rounded-md shadow-lg bottom-3 ring-1 ring-black ring-opacity-5 focus:outline-none"
              style={{ left: '240px' }}
            >
              <div className="py-1">
                <Link href="/settings">
                  <Menu.Item>
                    {({ active }) => (
                      <a
                        href="/settings"
                        className={classNames(
                          active ? 'bg-gray-100 text-gray-900' : 'text-gray-700',
                          'block px-4 py-2 text-sm',
                        )}
                      >
                        Account settings
                      </a>
                    )}
                  </Menu.Item>
                </Link>

                <Menu.Item>
                  {({ active }) => (
                    <a
                      href="mailto:feedback@authmoji.com"
                      className={classNames(
                        active ? 'bg-gray-100 text-gray-900' : 'text-gray-700',
                        'block px-4 py-2 text-sm',
                      )}
                    >
                      Feedback
                    </a>
                  )}
                </Menu.Item>

                <Menu.Item>
                  {({ active }) => (
                    <a
                      href="mailto:support@authmoji.com"
                      className={classNames(
                        active ? 'bg-gray-100 text-gray-900' : 'text-gray-700',
                        'block px-4 py-2 text-sm',
                      )}
                    >
                      Support
                    </a>
                  )}
                </Menu.Item>

                <Menu.Item>
                  {({ active }) => (
                    <a
                      href="https://docs.authmoji.com"
                      className={classNames(
                        active ? 'bg-gray-100 text-gray-900' : 'text-gray-700',
                        'block px-4 py-2 text-sm',
                      )}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Documentation
                    </a>
                  )}
                </Menu.Item>
              </div>

              <div className="py-1">
                <Link href="/logout">
                  <Menu.Item>
                    {({ active }) => (
                      <a
                        href="/logout"
                        className={classNames(
                          active ? 'bg-gray-100 text-gray-900' : 'text-gray-700',
                          'block px-4 py-2 text-sm',
                        )}
                      >
                        Sign out
                      </a>
                    )}
                  </Menu.Item>
                </Link>
              </div>
            </Menu.Items>
          </Transition>
        </>
      )}
    </Menu>
  );
}

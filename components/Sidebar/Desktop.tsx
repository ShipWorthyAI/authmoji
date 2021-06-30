import { CogIcon, CreditCardIcon, HomeIcon, UsersIcon } from '@heroicons/react/solid';
import { Account } from '@prisma/client';
import Link from 'next/link';
import { useRouter } from 'next/router';
import React from 'react';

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

export const DesktopSidebar = ({ accounts }: { accounts: Account[] }) => {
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
                <AccountSelect accounts={accounts} />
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

          <div className="flex flex-shrink-0 p-4 border-t border-gray-200">
            <Link href="/profile">
              <a href="/profile" className="flex-shrink-0 block w-full group">
                <div className="flex items-center">
                  <div>
                    <img
                      className="inline-block rounded-full h-9 w-9"
                      src="https://gravatar.com/avatar/b5004b9e4eb5b9ac0c86d2738a02ead5?s=250"
                      alt=""
                    />
                  </div>
                  <div className="ml-3">
                    <p className="text-sm font-medium text-gray-700 group-hover:text-gray-900">Chris Lott</p>
                    <p className="text-xs font-medium text-gray-500 group-hover:text-gray-700">chris@lott.io</p>
                  </div>
                </div>
              </a>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

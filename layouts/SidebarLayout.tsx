import {
  CogIcon,
  DocumentTextIcon,
  HomeIcon,
  InformationCircleIcon,
  LockClosedIcon,
  LogoutIcon,
  SupportIcon,
  UsersIcon,
} from '@heroicons/react/outline';
import cn from 'clsx';
import Link from 'next/link';
import { useRouter } from 'next/router';
import * as React from 'react';

export const SidebarLayout = ({ children, accounts }) => {
  return (
    <div className="container flex min-h-screen mx-auto text-gray-500">
      <div className="hidden md:block">
        <Sidebar accounts={accounts} />
      </div>

      <main className="flex-1 max-w-full p-4 pt-4 pb-20 pl-4 mb:pb-0 md:pt-12 md:pl-8">{children}</main>
    </div>
  );
};

const Sidebar = ({ accounts }) => {
  return (
    <nav className="sticky top-0 flex flex-col w-40 h-full max-h-screen p-4 text-sm lg:w-56">
      <div className="flex items-center w-full h-10 text-xl font-bold">
        🔑 Auth<span style={{ color: '#3645F5' }}>moji</span>
      </div>

      <button
        className={cn(
          'bg-white cursor-pointer duration-150 flex font-medium gap-2 hover:text-gray-900 md:grid mt-2 p-2 pointer-events-none rounded-lg shadow text-gray-900 text-left text-sm transition-all w-full',
        )}
        style={{
          gridTemplateColumns: '20px 1fr',
        }}
      >
        <div
          className="flex items-center justify-center w-full h-full"
          style={{ background: 'rgba(57, 69, 236, 0.1)' }}
        >
          <LockClosedIcon className="text-gray-600" width="20px" height="20px" />
        </div>

        <div className="hidden md:inline-block">{accounts ? accounts[0].name : ''}</div>
      </button>

      <div className="grid w-full grid-cols-1 gap-2 my-3 cursor-pointer md:my-10">
        <SidebarItem href="/dashboard" IconComponent={HomeIcon}>
          Dashboard
        </SidebarItem>

        <SidebarItem href="/users" IconComponent={UsersIcon}>
          Users
        </SidebarItem>

        <SidebarItem href="/settings" IconComponent={CogIcon}>
          Settings
        </SidebarItem>
      </div>

      <div className="mt-4 md:mt-0 md:flex-1"></div>

      <div className="w-full mb-2 text-gray-500">
        <SidebarLink href="https://docs.authmoji.com" IconComponent={DocumentTextIcon}>
          Documentation
        </SidebarLink>

        <SidebarLink href="mailto:help@authmoji.com" IconComponent={SupportIcon}>
          Need Help?
        </SidebarLink>

        <SidebarLink href="mailto:feedback@authmoji.com" IconComponent={InformationCircleIcon}>
          Give Feedback
        </SidebarLink>

        <SidebarLink href="/logout" IconComponent={LogoutIcon}>
          Sign Out
        </SidebarLink>
      </div>
    </nav>
  );
};

const SidebarItem: React.FunctionComponent<{
  href: string;
  IconComponent: React.FunctionComponent<React.ComponentProps<'svg'>>;
}> = ({ href, children, IconComponent }) => {
  const router = useRouter();
  return (
    <Link href={href} passHref>
      <a
        className={cn(
          'w-full text-sm font-medium rounded flex justify-center md:grid gap-2 transition-all duration-150 items-center text-gray-900 hover:text-gray-900 pointer-events-none p-2 cursor-pointer',
          {
            'bg-gray-200': router.asPath === href,
          },
        )}
        style={{
          gridTemplateColumns: '20px 1fr',
        }}
      >
        <div className="flex items-center justify-center w-full h-full">
          <IconComponent className="text-gray-600" width="20px" height="20px" />
        </div>

        <div className="hidden md:inline-block">{children}</div>
      </a>
    </Link>
  );
};

const SidebarLink: React.FunctionComponent<{
  href: string;
  IconComponent: React.FunctionComponent<React.ComponentProps<'svg'>>;
}> = ({ href, children, IconComponent }) => {
  return (
    <Link href={href} passHref>
      <a className={cn('flex w-full p-2 text-left text-current hover:text-gray-600')}>
        <IconComponent className="mr-1" width="20px" height="20px" />
        {children}
      </a>
    </Link>
  );
};

export const getLayout = (page, layoutProps) => <SidebarLayout {...layoutProps}>{page}</SidebarLayout>;

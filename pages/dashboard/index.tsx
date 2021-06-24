import { Transition } from '@headlessui/react';
import { GetServerSidePropsContext } from 'next';
import * as React from 'react';
import { Fragment, useState } from 'react';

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

  return {
    props: {
      token,
      accounts,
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

export default function Dashboard({ token, accounts }) {
  if (!token) {
    return <Loading />;
  }

  return (
    <div>
      <SuccessDialog />

      <div className="flex items-center mb-2 sm:mb-3 sm:justify-between">
        <div className="flex-1 min-w-0 mb-1">
          <h1 className="mt-1 text-3xl font-bold text-gray-800">Dashboard</h1>
          <div className="items-center self-center hidden mt-1 space-x-2 text-gray-700 sm:flex">
            {accounts[0].email}
          </div>
        </div>

        <div aria-expanded="false">
          <button
            className="relative flex items-center px-3 pr-2 overflow-hidden text-sm font-semibold text-center text-gray-800 truncate bg-white rounded-lg hover:bg-gray-100 focus:outline-none focus:shadow-outline-gray md:text-left md:shadow"
            style={{ height: '36px' }}
          >
            Last 30 days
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
      </div>

      <div className="container grid flex-wrap grid-cols-1 gap-5 mb-5 sm:grid-cols-2">
        <DashboardCard title="Auths">
          <div className="h-56 p-8">
            <div className="flex items-end h-full pb-4 border-b">
              <GraphBar primary="40%" primaryColor="#3645F5" />
              <GraphBar primary="60%" primaryColor="#3645F5" />
              <GraphBar primary="50%" primaryColor="#3645F5" />
              <GraphBar primary="80%" primaryColor="#3645F5" />
              <GraphBar primary="30%" primaryColor="#3645F5" />
              <GraphBar primary="15%" primaryColor="#3645F5" />
              <GraphBar primary="5%" primaryColor="#3645F5" />
              <GraphBar primary="10%" primaryColor="#3645F5" />
              <GraphBar primary="70%" primaryColor="#3645F5" />
              <GraphBar primary="99%" primaryColor="#3645F5" />
              <GraphBar primary="40%" primaryColor="#3645F5" />
              <GraphBar primary="20%" primaryColor="#3645F5" />
              <GraphBar primary="25%" primaryColor="#3645F5" />
              <GraphBar primary="60%" primaryColor="#3645F5" />
              <GraphBar primary="75%" primaryColor="#3645F5" />
              <GraphBar primary="50%" primaryColor="#3645F5" />
              <GraphBar primary="70%" primaryColor="#3645F5" />
            </div>
          </div>
        </DashboardCard>

        <DashboardCard title="Failures">
          <div className="h-56 p-8">
            <div className="flex items-end h-full pb-4 border-b">
              <GraphBar primary="40%" primaryColor="#F8D657" secondary="" secondaryColor="#ED7C7C" />
              <GraphBar primary="60%" primaryColor="#F8D657" secondary="" secondaryColor="#ED7C7C" />
              <GraphBar primary="50%" primaryColor="#F8D657" secondary="" secondaryColor="#ED7C7C" />
              <GraphBar primary="80%" primaryColor="#F8D657" secondary="5%" secondaryColor="#ED7C7C" />
              <GraphBar primary="30%" primaryColor="#F8D657" secondary="" secondaryColor="#ED7C7C" />
              <GraphBar primary="15%" primaryColor="#F8D657" secondary="" secondaryColor="#ED7C7C" />
              <GraphBar primary="5%" primaryColor="#F8D657" secondary="" secondaryColor="#ED7C7C" />
              <GraphBar primary="10%" primaryColor="#F8D657" secondary="" secondaryColor="#ED7C7C" />
              <GraphBar primary="70%" primaryColor="#F8D657" secondary="10%" secondaryColor="#ED7C7C" />
              <GraphBar primary="99%" primaryColor="#F8D657" secondary="" secondaryColor="#ED7C7C" />
              <GraphBar primary="40%" primaryColor="#F8D657" secondary="" secondaryColor="#ED7C7C" />
              <GraphBar primary="20%" primaryColor="#F8D657" secondary="" secondaryColor="#ED7C7C" />
              <GraphBar primary="25%" primaryColor="#F8D657" secondary="" secondaryColor="#ED7C7C" />
              <GraphBar primary="60%" primaryColor="#F8D657" secondary="" secondaryColor="#ED7C7C" />
              <GraphBar primary="75%" primaryColor="#F8D657" secondary="5%" secondaryColor="#ED7C7C" />
              <GraphBar primary="50%" primaryColor="#F8D657" secondary="" secondaryColor="#ED7C7C" />
              <GraphBar primary="70%" primaryColor="#F8D657" secondary="" secondaryColor="#ED7C7C" />
            </div>
          </div>
        </DashboardCard>
      </div>

      <DashboardCard title="Recent Logins">
        <div className="rounded-b-lg">
          <div className="">
            <div className="flex px-6 py-3 text-xs font-medium leading-4 tracking-wider text-gray-600 uppercase border-b border-gray-200 bg-gray-50">
              <div className="flex-1">User</div>
              <div className="flex-1">Location</div>
              <div className="flex-1">Type</div>
              <div className="flex-1">Attempts</div>
            </div>

            <div>
              <div className="flex items-center px-6 py-3">
                <div className="flex-1">
                  <div>Chris Lott</div>
                  <div className="text-xs">chris@authmoji.com</div>
                </div>
                <div className="flex-1">Austin, TX</div>
                <div className="flex-1">SMS</div>
                <div className="flex-1">1</div>
              </div>

              <div className="flex items-center px-6 py-3 border-t">
                <div className="flex-1">
                  <div>Marcus Triest</div>
                  <div className="text-xs">marcus@authmoji.com</div>
                </div>
                <div className="flex-1">Austin, TX</div>
                <div className="flex-1">SMS</div>
                <div className="flex-1">1</div>
              </div>
            </div>
          </div>
        </div>
      </DashboardCard>
    </div>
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
      className="flex flex-col items-end w-5 mx-1 rounded-t"
      style={{ height: primary, backgroundColor: !secondary && primaryColor }}
    >
      {secondary && (
        <>
          <div
            style={{
              height: secondary,
              backgroundColor: secondaryColor,
            }}
          />

          <div
            className="flex-1"
            style={{
              // height: primary,
              backgroundColor: primaryColor,
            }}
          />
        </>
      )}
    </div>
  );
};

const DashboardCard = ({ title, children }) => {
  return (
    <div className="flex-1 w-full bg-white rounded-lg shadow-md">
      <div className="relative flex items-center px-4 py-5 border-b border-gray-200 sm:px-6">
        <h3 className="flex-1 text-lg font-medium leading-6 text-gray-900">{title}</h3>
      </div>
      {children}
    </div>
  );
};

Dashboard.getLayout = getLayout;

import { Dialog, FocusTrap, RadioGroup, Transition } from '@headlessui/react';
import { CheckIcon } from '@heroicons/react/outline';
import { QuestionMarkCircleIcon } from '@heroicons/react/solid';
import { GetServerSidePropsContext } from 'next';
import Link from 'next/link';
import * as React from 'react';
import { Fragment, useState } from 'react';

import { Loading } from '../../components/Loading';
import { getLayout } from '../../layouts/SidebarLayout';

function classNames(...classes) {
  return classes.filter(Boolean).join(' ');
}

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
export default function Billing({ token, account }) {
  const [isOpen, setIsOpen] = React.useState(false);
  if (!token || !account) {
    return <Loading />;
  }

  const openNiceTry = e => {
    e.preventDefault();
    setIsOpen(true);
  };

  return (
    <>
      <div className="absolute inset-0 z-10 transition-opacity bg-gray-500 bg-opacity-75" />

      <div className="absolute inset-0 z-20 flex items-center justify-center">
        <div className="inline-block px-4 pt-5 pb-4 overflow-hidden text-left align-bottom transition-all transform bg-white rounded-lg shadow-xl sm:my-8 sm:align-middle sm:max-w-sm sm:w-full sm:p-6">
          <div>
            <div className="flex items-center justify-center w-12 h-12 mx-auto text-2xl bg-green-100 rounded-full">
              💸
            </div>
            <div className="mt-3 text-center sm:mt-5">
              <h3 className="text-lg font-medium leading-6 text-gray-900">Coming soon!</h3>
              <div className="mt-2">
                <p className="text-sm text-gray-500">
                  <a
                    className="underline"
                    href="https://twitter.com/authmoji"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Follow us
                  </a>{' '}
                  on Twitter for an announcement when subscriptions are launched.
                </p>
              </div>
            </div>
          </div>
          <div className="mt-5 sm:mt-6">
            <Link href="/dashboard">
              <a
                href="/dashboard"
                className="inline-flex justify-center w-full px-4 py-2 text-base font-medium text-white bg-indigo-600 border border-transparent rounded-md shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:text-sm"
              >
                Go back to dashboard
              </a>
            </Link>
          </div>
        </div>
      </div>

      <div className="flex items-center px-4 mx-auto mt-8 max-w-7xl sm:px-6 md:px-8">
        <div className="flex-1">
          <h1 className="text-2xl font-semibold text-gray-900">Billing</h1>
          {account.domain && (
            <a href={account.domain} className="text-sm text-gray-500">
              {account.domain}
            </a>
          )}
        </div>
      </div>

      <div className="px-4 py-6 mx-auto space-y-6 max-w-7xl sm:px-6 md:px-8">
        <PaymentDetails openNiceTry={openNiceTry} />
        <PlanSelection openNiceTry={openNiceTry} />
        <BillingHistory />
      </div>

      <NiceTry isOpen={isOpen} />
    </>
  );
}

function PaymentDetails({ openNiceTry }) {
  return (
    <section aria-labelledby="payment_details_heading">
      <form onSubmit={openNiceTry}>
        <div className="shadow sm:rounded-md sm:overflow-hidden">
          <div className="px-4 py-6 bg-white sm:p-6">
            <div>
              <h2 id="payment_details_heading" className="text-lg font-medium leading-6 text-gray-900">
                Payment details
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Update your billing information. Please note that updating your location could affect your tax rates.
              </p>
            </div>

            <div className="grid grid-cols-4 gap-6 mt-6">
              <div className="col-span-4 sm:col-span-2">
                <label htmlFor="first_name" className="block text-sm font-medium text-gray-700">
                  First name
                </label>
                <input
                  type="text"
                  name="first_name"
                  id="first_name"
                  autoComplete="cc-given-name"
                  className="block w-full px-3 py-2 mt-1 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                />
              </div>

              <div className="col-span-4 sm:col-span-2">
                <label htmlFor="last_name" className="block text-sm font-medium text-gray-700">
                  Last name
                </label>
                <input
                  type="text"
                  name="last_name"
                  id="last_name"
                  autoComplete="cc-family-name"
                  className="block w-full px-3 py-2 mt-1 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                />
              </div>

              <div className="col-span-4 sm:col-span-2">
                <label htmlFor="email_address" className="block text-sm font-medium text-gray-700">
                  Email address
                </label>
                <input
                  type="text"
                  name="email_address"
                  id="email_address"
                  autoComplete="email"
                  className="block w-full px-3 py-2 mt-1 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                />
              </div>

              <div className="col-span-4 sm:col-span-1">
                <label htmlFor="expiration_date" className="block text-sm font-medium text-gray-700">
                  Expration date
                </label>
                <input
                  type="text"
                  name="expiration_date"
                  id="expiration_date"
                  autoComplete="cc-exp"
                  className="block w-full px-3 py-2 mt-1 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  placeholder="MM / YY"
                />
              </div>

              <div className="col-span-4 sm:col-span-1">
                <label htmlFor="security_code" className="flex items-center text-sm font-medium text-gray-700">
                  <span>Security code</span>
                  <QuestionMarkCircleIcon className="flex-shrink-0 w-5 h-5 ml-1 text-gray-300" aria-hidden="true" />
                </label>
                <input
                  type="text"
                  name="security_code"
                  id="security_code"
                  autoComplete="cc-csc"
                  className="block w-full px-3 py-2 mt-1 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                />
              </div>

              <div className="col-span-4 sm:col-span-2">
                <label htmlFor="country" className="block text-sm font-medium text-gray-700">
                  Country / Region
                </label>
                <select
                  id="country"
                  name="country"
                  autoComplete="country"
                  className="block w-full px-3 py-2 mt-1 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                >
                  <option>United States</option>
                  <option>Canada</option>
                  <option>Mexico</option>
                </select>
              </div>

              <div className="col-span-4 sm:col-span-2">
                <label htmlFor="postal_code" className="block text-sm font-medium text-gray-700">
                  ZIP / Postal
                </label>
                <input
                  type="text"
                  name="postal_code"
                  id="postal_code"
                  autoComplete="postal-code"
                  className="block w-full px-3 py-2 mt-1 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                />
              </div>
            </div>
          </div>
          <div className="px-4 py-3 text-right bg-gray-50 sm:px-6">
            <button
              type="submit"
              className="inline-flex justify-center px-4 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-md shadow-sm hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
            >
              Save
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}

function PlanSelection({ openNiceTry }) {
  const [selectedPlan, setSelectedPlan] = useState(plans[0].name);

  return (
    <section aria-labelledby="plan_heading">
      <form onSubmit={openNiceTry}>
        <div className="shadow sm:rounded-md sm:overflow-hidden">
          <div className="px-4 py-6 space-y-6 bg-white sm:p-6">
            <div>
              <h2 id="plan_heading" className="text-lg font-medium leading-6 text-gray-900">
                Plan
              </h2>
            </div>

            <RadioGroup value={selectedPlan} onChange={setSelectedPlan}>
              <RadioGroup.Label className="sr-only">Server size</RadioGroup.Label>
              <div className="space-y-4">
                {plans.map(plan => (
                  <RadioGroup.Option
                    key={plan.name}
                    value={plan.name}
                    className={({ active }) =>
                      classNames(
                        active ? 'ring-1 ring-offset-2 ring-indigo-500' : '',
                        'relative block rounded-lg border border-gray-300 bg-white shadow-sm px-6 py-4 cursor-pointer hover:border-gray-400 sm:flex sm:justify-between focus:outline-none',
                      )
                    }
                  >
                    {({ checked }) => (
                      <>
                        <div className="flex items-center">
                          <div className="text-sm">
                            <RadioGroup.Label as="p" className="font-medium text-gray-900">
                              {plan.name}
                            </RadioGroup.Label>
                            <RadioGroup.Description as="div" className="text-gray-500">
                              <p className="sm:inline">{plan.description}</p>
                            </RadioGroup.Description>
                          </div>
                        </div>
                        <RadioGroup.Description
                          as="div"
                          className="flex mt-2 text-sm sm:mt-0 sm:block sm:ml-4 sm:text-right"
                        >
                          <div className="font-medium text-gray-900">{plan.price}</div>
                          <div className="ml-1 text-gray-500 sm:ml-0">{plan.limit}</div>
                        </RadioGroup.Description>
                        <div
                          className={classNames(
                            checked ? 'border-indigo-500' : 'border-transparent',
                            'absolute -inset-px rounded-lg border-2 pointer-events-none',
                          )}
                          aria-hidden="true"
                        />
                      </>
                    )}
                  </RadioGroup.Option>
                ))}
              </div>
            </RadioGroup>
          </div>
          <div className="px-4 py-3 text-right bg-gray-50 sm:px-6">
            <button
              type="submit"
              className="inline-flex justify-center px-4 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-md shadow-sm hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
            >
              Save
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}

function BillingHistory() {
  return (
    <section aria-labelledby="billing_history_heading">
      <div className="pt-6 bg-white shadow sm:rounded-md sm:overflow-hidden">
        <div className="px-4 sm:px-6">
          <h2 id="billing_history_heading" className="text-lg font-medium leading-6 text-gray-900">
            Billing history
          </h2>
        </div>
        <div className="flex flex-col mt-6">
          <div className="-my-2 overflow-x-auto sm:-mx-6 lg:-mx-8">
            <div className="inline-block min-w-full py-2 align-middle sm:px-6 lg:px-8">
              <div className="overflow-hidden border-t border-gray-200">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th
                        scope="col"
                        className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase"
                      >
                        Date
                      </th>
                      <th
                        scope="col"
                        className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase"
                      >
                        Description
                      </th>
                      <th
                        scope="col"
                        className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase"
                      >
                        Auths
                      </th>
                      <th
                        scope="col"
                        className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase"
                      >
                        Amount
                      </th>

                      <th
                        scope="col"
                        className="relative px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase"
                      >
                        <span className="sr-only">View receipt</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {payments.length ? (
                      payments.map(payment => (
                        <tr key={payment.id}>
                          <td className="px-6 py-4 text-sm font-medium text-gray-900 whitespace-nowrap">
                            <time dateTime={payment.datetime}>{payment.date}</time>
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">{payment.description}</td>
                          <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">{payment.amount}</td>
                          <td className="px-6 py-4 text-sm font-medium text-right whitespace-nowrap">
                            <a href={payment.href} className="text-orange-600 hover:text-orange-900">
                              View receipt
                            </a>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr className="block p-5 text-sm text-gray-500">
                        Subscribe to the PRO plan to see your billing history
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function NiceTry({ isOpen }) {
  return (
    <Transition.Root show={isOpen} as={Fragment}>
      <Dialog as="div" static className="fixed inset-0 z-10 overflow-y-auto" open={isOpen} onClose={() => {}}>
        <div className="flex items-end justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:block sm:p-0">
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-300"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-200"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <Dialog.Overlay className="fixed inset-0 transition-opacity bg-gray-500 bg-opacity-75" />
          </Transition.Child>

          <span className="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">
            &#8203;
          </span>
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-300"
            enterFrom="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
            enterTo="opacity-100 translate-y-0 sm:scale-100"
            leave="ease-in duration-200"
            leaveFrom="opacity-100 translate-y-0 sm:scale-100"
            leaveTo="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
          >
            <div className="inline-block px-4 pt-5 pb-4 overflow-hidden text-left align-bottom transition-all transform bg-white rounded-lg shadow-xl sm:my-8 sm:align-middle sm:max-w-sm sm:w-full sm:p-6">
              <div>
                <div className="flex items-center justify-center w-12 h-12 mx-auto text-2xl bg-green-100 rounded-full">
                  🤓
                </div>
                <div className="mt-3 text-center sm:mt-5">
                  <Dialog.Title as="h3" className="text-lg font-medium leading-6 text-gray-900">
                    Hah, nice try!
                  </Dialog.Title>
                  <div className="mt-2">
                    <p className="text-sm text-gray-500">
                      Take a screenshot and shoot us a message, and we'll give you an additional 1000 auths for free!
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-5 sm:mt-6">
                <Link href="/dashboard">
                  <a
                    href="/dashboard"
                    className="inline-flex justify-center w-full px-4 py-2 text-base font-medium text-white bg-indigo-600 border border-transparent rounded-md shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:text-sm"
                  >
                    Go back to dashboard
                  </a>
                </Link>
              </div>
            </div>
          </Transition.Child>
        </div>
      </Dialog>
    </Transition.Root>
  );
}

const plans = [
  { name: 'Free', price: 'FREE', description: 'Up to 1000 auths', limit: '' },
  { name: 'PRO', price: '$19', description: 'Unlimited auths · Email support · Custom theming', limit: '/ 1000 auths' },
];
const payments = [
  // {
  //   id: 1,
  //   date: '7/1/2021',
  //   datetime: '2021-07-01',
  //   description: 'Pro Plan',
  //   amount: '$19.00',
  //   href: '#',
  // },
  // More payments...
];

Billing.getLayout = getLayout;

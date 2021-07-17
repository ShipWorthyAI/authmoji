import { RadioGroup } from '@headlessui/react';
import { Account, Subscription } from '@prisma/client';
import classNames from 'clsx';
import { GetServerSidePropsContext } from 'next';
import * as React from 'react';
import { useState } from 'react';

import { Loading } from '../../components/Loading';
import { useInvoices } from '../../hooks/useInvoices';
import { getLayout } from '../../layouts/SidebarLayout';
import prisma from '../../lib/prisma';
import { getStripe } from '../../lib/stripe-client';
import { getURL } from '../../lib/url';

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

  let priceId = null;
  if (account.stripeCustomerId) {
    const subscription: Subscription = await prisma.subscription.findUnique({
      where: {
        accountId: account.id,
      },
    });

    if (subscription) {
      priceId = subscription.priceId;
    }
  }

  return {
    props: {
      token,
      account,
      accounts,
      priceId,
    },
  };
}
export default function Billing({ token, account, priceId }: { token: string; account: Account; priceId?: string }) {
  if (!token || !account) {
    return <Loading />;
  }

  return (
    <div className="relative h-screen -my-6 overflow-hidden">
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
        <PlanSelection token={token} account={account} priceId={priceId} />
        <BillingHistory token={token} accountId={account.id} />
      </div>
    </div>
  );
}

function PlanSelection({ token, account, priceId }: { token: string; account: Account; priceId?: string }) {
  const [isLoading, setIsLoading] = useState(false);
  const [selectedPriceId, setSelectedPriceId] = useState(priceId);
  const isDisabled = selectedPriceId === priceId || isLoading;
  const isCancelSubscription = priceId && selectedPriceId === null;

  let buttonText = 'Subscribe';
  if (isLoading) {
    buttonText = 'Subscribing...';
  } else if (isCancelSubscription) {
    buttonText = 'Cancel Subscription';
  }

  const handleCheckout = async () => {
    if (isCancelSubscription) {
      window.location.href = `mailto:support@authmoji.com?subject=Cancel Subscription&body=${encodeURIComponent(
        `Hello,\n\nPlease cancel my subscription for account: ${account.id}.\n\nThank you!`,
      )}`;
    }

    if (selectedPriceId === priceId || selectedPriceId === null) return;

    setIsLoading(true);

    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'post',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ priceId: selectedPriceId, accountId: account.id }),
      });
      const { sessionId, message } = await res.json();

      if (res.ok && sessionId) {
        const stripe = await getStripe();
        await stripe.redirectToCheckout({ sessionId });
      } else {
        alert(message);
      }
    } catch (error) {
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section aria-labelledby="plan_heading">
      <form>
        <div className="shadow sm:rounded-md sm:overflow-hidden">
          <div className="px-4 py-6 space-y-6 bg-white sm:p-6">
            <div>
              <h2 id="plan_heading" className="text-lg font-medium leading-6 text-gray-900">
                Plan
              </h2>
            </div>

            <RadioGroup value={selectedPriceId} onChange={setSelectedPriceId}>
              <RadioGroup.Label className="sr-only">Authmoji Plan</RadioGroup.Label>

              <div className="relative space-y-4">
                {plans.map(plan => (
                  <RadioGroup.Option
                    key={plan.id}
                    value={plan.id}
                    disabled={plan.disabled}
                    className={({ active }) =>
                      classNames(
                        active ? '' : '',
                        'relative block rounded-lg border border-gray-300 bg-white shadow-sm px-6 py-4 cursor-pointer hover:border-gray-400 outline-none focus:outline-none',
                      )
                    }
                  >
                    {({ checked }) => (
                      <>
                        <div className="flex items-center">
                          <div className="flex-1 text-sm">
                            <RadioGroup.Label as="div" className="font-medium text-gray-900">
                              <div className="flex items-center">
                                <div>{plan.name}</div>
                                {priceId === plan.id && (
                                  <span className="ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 whitespace-nowrap">
                                    Current Plan
                                  </span>
                                )}
                                {plan.disabled && (
                                  <span className="ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800 whitespace-nowrap">
                                    Coming Soon
                                  </span>
                                )}
                              </div>
                            </RadioGroup.Label>
                          </div>

                          <RadioGroup.Description as="div" className="flex-1 space-y-1">
                            {plan.prices.map(price => (
                              <div key={price.price} className="flex items-center text-sm text-center">
                                <div className="font-medium text-gray-900">{price.price}</div>
                                <div className="ml-2 text-gray-500">{price.limit}</div>
                              </div>
                            ))}
                          </RadioGroup.Description>

                          <RadioGroup.Description
                            as="div"
                            className={classNames(
                              checked ? 'text-orange-700' : 'text-gray-500',
                              'flex flex-wrap lg:flex-nowrap justify-end space-x-2 flex-1 ml-6 pl-1 text-sm md:ml-0 md:pl-0 text-right',
                            )}
                          >
                            {plan.features.map((feature, index) => (
                              <React.Fragment key={index}>
                                <div className="whitespace-nowrap">{feature}</div>
                                <div className="hidden sm:block">
                                  {plan.features.length > 1 && index < plan.features.length - 1 ? ' · ' : ''}
                                </div>
                              </React.Fragment>
                            ))}
                          </RadioGroup.Description>
                        </div>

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
              className={classNames(
                'inline-flex justify-center px-4 py-2 text-sm font-medium text-white border border-transparent rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 select-none',
                {
                  'cursor-pointer bg-indigo-600 hover:bg-indigo-500': !isDisabled,
                  'cursor-not-allowed bg-indigo-400': isDisabled,
                },
              )}
              disabled={isDisabled}
              onClick={handleCheckout}
            >
              {buttonText}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}

function BillingHistory({ token, accountId }: { accountId: string; token: string }) {
  const { invoices, isLoading, isError } = useInvoices(accountId, token);
  return (
    <section aria-labelledby="billing_history_heading">
      <div className="flex-1 w-full bg-white rounded-lg shadow-md">
        <div className="relative flex items-center px-4 py-5 border-b border-gray-200 sm:px-6">
          <h3 className="flex-1 text-lg font-medium leading-6 text-gray-900">Billing history</h3>
        </div>

        <div className="rounded-b-lg">
          <div>
            <div className="flex px-6 py-3 text-xs font-medium leading-4 tracking-wider text-gray-500 uppercase border-b border-gray-200 bg-gray-50">
              <div className="flex-1">Date</div>
              <div className="flex-1">Auths</div>
              <div className="flex-1">Amount</div>
              <div className="flex-1">Description</div>
              <div className="flex-1"></div>
              <div></div>
            </div>

            <div className="text-sm">
              {invoices.length ? (
                invoices.map(invoice => {
                  return (
                    <div key={invoice.id} className="flex items-center px-6 py-3 border-t">
                      <div className="flex-1">
                        <div>{new Date(invoice.periodEnd).toLocaleDateString()}</div>
                      </div>
                      <div className="flex-1">{invoice.quantity}</div>
                      <div className="flex-1">${invoice.amountDue / 100}</div>
                      <div className="flex-1">{invoice.description}</div>
                      <div className="flex-1 text-right">
                        {invoice.hostedInvoiceUrl ? (
                          <a
                            className="text-indigo-500"
                            href={invoice.hostedInvoiceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            View invoice
                          </a>
                        ) : (
                          'Pending'
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="flex items-center justify-center flex-1 p-5 text-gray-500">
                  <span className="text-sm">
                    {isLoading ? 'Loading...' : 'Subscribe to a plan to see your billing history.'}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const plans = [
  { id: null, name: 'Basic', prices: [{ price: 'Free', limit: '' }], features: ['Up to 1000 auths'] },
  {
    id: 'price_1JDwUaEXDreSrPKm2mQNObnq', // TODO: dynamically fetch from stripe
    name: 'Standard',
    prices: [{ price: '$19', limit: '/ 1000 auths' }],
    features: ['Unlimited Auths', 'Email Support'],
  },
  {
    id: '2',
    name: 'Pro',
    prices: [
      // { price: '$99', limit: '/ month' },
      // { price: '$19', limit: '/ 1000 auths' },
    ],
    features: ['Unlimited Auths', 'Priority Support', 'Teams', 'Custom Branding'],
    disabled: true,
  },
];

Billing.getLayout = getLayout;

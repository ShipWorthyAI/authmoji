import { withSentry } from '@sentry/nextjs';
import { NextApiRequest, NextApiResponse } from 'next';

import { getAccountWithSubscription } from '../../../../lib/accounts';
import { INTERNAL_ERROR, NOT_AUTHORIZED, SEQUENCE_NOT_FOUND } from '../../../../lib/errors';
import { removeTokenCookie, verifyTokenHeader } from '../../../../lib/jwt';
import { stripe } from '../../../../lib/stripe';

const invoices = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method === 'GET') {
    const decodedToken = verifyTokenHeader(req);
    if (!decodedToken) {
      removeTokenCookie(res);
      res.status(401).json(NOT_AUTHORIZED);
    }

    const { id } = req.query;

    const account = await getAccountWithSubscription({ id: id.toString() });
    if (!account || account.ownerId !== decodedToken.userId) {
      return res.status(404).json(SEQUENCE_NOT_FOUND);
    }

    if (!account.Subscription?.id) {
      return res.status(200).json([]);
    }

    try {
      const { data: invoices } = await stripe.invoices.list({ subscription: account.Subscription.id });
      const upcomingInvoice = await stripe.invoices.retrieveUpcoming({
        subscription: account.Subscription.id,
      });

      return res.status(200).json([upcomingInvoice].map(MapInvoices).concat(invoices.map(MapInvoices)));
    } catch (err) {
      console.log(err);
      res.status(500).json(INTERNAL_ERROR);
    }
  } else {
    res.setHeader('Allow', 'GET');
    res.status(405).end('Method Not Allowed');
  }
};

export default withSentry(invoices);

const MapInvoices = invoice => {
  const lineItem = invoice.lines.data[0];

  return {
    id: invoice.id || lineItem.id,
    amountDue: invoice.amount_due,
    amountPaid: invoice.amount_paid,
    periodStart: invoice.period_start * 1000,
    periodEnd: invoice.period_end * 1000,
    status: invoice.status,
    hostedInvoiceUrl: invoice.hosted_invoice_url,

    quantity: lineItem.quantity,
    description: lineItem.description,
  };
};

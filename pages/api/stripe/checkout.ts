import { withSentry } from '@sentry/nextjs';
import { NextApiRequest, NextApiResponse } from 'next';

import { INTERNAL_ERROR, NOT_AUTHORIZED } from '../../../lib/errors';
import { removeTokenCookie, verifyTokenHeader } from '../../../lib/jwt';
import { createOrRetrieveCustomer, stripe } from '../../../lib/stripe';
import { getAppUrl } from '../../../lib/url';

const createCheckoutSession = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method === 'POST') {
    const decodedToken = verifyTokenHeader(req);
    if (!decodedToken) {
      removeTokenCookie(res);
      res.status(401).json(NOT_AUTHORIZED);
    }

    const { accountId, priceId } = req.body;

    try {
      const customer = await createOrRetrieveCustomer(decodedToken.userId, accountId);

      const session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        payment_method_types: ['card'],
        billing_address_collection: 'required',

        customer,
        line_items: [
          {
            price: priceId,
          },
        ],
        success_url: `${getAppUrl()}/billing`,
        cancel_url: `${getAppUrl()}/billing`,
      });

      return res.status(200).json({ sessionId: session.id });
    } catch (err) {
      console.log(err);
      res.status(500).json(INTERNAL_ERROR);
    }
  } else {
    res.setHeader('Allow', 'POST');
    res.status(405).end('Method Not Allowed');
  }
};

export default withSentry(createCheckoutSession);

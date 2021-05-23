import { NextApiRequest, NextApiResponse } from 'next';
import Twilio from 'twilio';

import { generateEmojis } from '../../../utils/generateEmojis';
import { shuffle } from '../../../utils/shuffle';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Get number param
  const { tel: phoneNumber } = req.query;

  if (req.method === 'POST') {
    // Generate emojis
    const emojis = generateEmojis();
    const answer = emojis.slice(0, 6);

    // Upsert into DB
    console.log('DB', { phoneNumber, answer, emojis });

    // Send first 6 emojis to tel
    console.log('Twilio', phoneNumber, answer);

    // TODO: handle error
    sendMessage(phoneNumber, answer).catch(console.error);

    // Return emojis to client
    res.status(200).json({
      emojis: shuffle(emojis),
    });
  } else {
    res.status(405).json({ message: 'Method not allowed' });
    res.end();
  }
}

async function sendMessage(phoneNumber, emojis) {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const client = Twilio(accountSid, authToken);

  if (process.env.NODE_ENV === 'development') {
    return new Promise(res => {
      setTimeout(() => {
        res(true);
      }, 5000);
    });
  }

  return client.messages.create({
    body: `Your Authmoji sequence:
${emojis.join('')}`,
    from: '+17372739944',
    to: `+1${phoneNumber}`,
  });
}

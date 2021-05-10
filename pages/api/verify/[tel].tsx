import { NextApiRequest, NextApiResponse } from 'next';

import { generateEmojis } from '../../../utils/generateEmojis';
import { shuffle } from '../../../utils/shuffle';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Get number param
  // const { tel: phoneNumber } = req.query;

  if (req.method === 'GET') {
    // Get emojis from the DB
    res.status(200).json({
      emojis: shuffle(generateEmojis()),
    });
  } else if (req.method === 'POST') {
    // Return emojis to client
    const { emojis } = JSON.parse(req.body);
    const answer = generateEmojis().slice(0, 6);

    if (JSON.stringify(emojis) === JSON.stringify(answer)) {
      res.status(200).json({
        message: 'Success',
      });
    } else {
      res.status(400).json({
        message: 'Failed',
      });
    }
  } else {
    res.status(405).json({ message: 'Method not allowed' });
    res.end();
  }
}

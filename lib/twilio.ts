import Twilio from 'twilio';

export async function sendMessage(tel: string, body: string) {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const client = Twilio(accountSid, authToken);

  if (process.env.NODE_ENV === 'development') {
    console.log('Not sending message during development');
    return new Promise(res => setTimeout(() => res(true), 5000));
  }

  return client.messages.create({
    body,
    from: process.env.TWILIO_NUMBER,
    to: `+1${tel}`,
  });
}

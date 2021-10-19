import Twilio from 'twilio';

export const sendMessage = (tel: string, body: string) => {
  console.log('Sending text message to', tel, body);

  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const client = Twilio(accountSid, authToken);

  if (process.env.NODE_ENV === 'development') {
    console.log('Not sending message during development');
    return new Promise(res => setTimeout(() => res({}), 1000));
  }

  return client.messages.create({
    body,
    to: `+${tel}`,
    messagingServiceSid: process.env.TWILIO_MESSAGE_SERVICE,
  });
};

import twilio from "twilio";

export type SendMessageResult = {
  sid?: string;
  errorMessage?: string | null;
};

export const sendMessage = async (
  tel: string,
  body: string
): Promise<SendMessageResult> => {
  console.log("Sending text message to", tel, body);

  if (process.env.NODE_ENV === "development") {
    console.log("Not sending message during development");
    await new Promise<void>((resolve) => setTimeout(resolve, 1000));
    return {};
  }

  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const client = twilio(accountSid, authToken);

  return client.messages.create({
    body,
    to: `+${tel}`,
    messagingServiceSid: process.env.TWILIO_MESSAGE_SERVICE,
  });
};

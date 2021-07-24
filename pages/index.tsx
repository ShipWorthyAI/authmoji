import cn from 'clsx';
import { GetServerSidePropsContext } from 'next';
import { useRouter } from 'next/router';
import * as React from 'react';

import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { verifyTokenCookie } from '../lib/jwt';

export async function getServerSideProps(context: GetServerSidePropsContext) {
  // If we're already logged in, just go to the dashboard
  const decodedToken = verifyTokenCookie(context);
  if (decodedToken) {
    return {
      redirect: {
        destination: '/dashboard',
        permanent: false,
      },
    };
  }

  return {
    props: {},
  };
}

export default function IndexPage() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [phoneNumber, setPhoneNumber] = React.useState('');
  const sanitizedNumber = phoneNumber.replace(/[^0-9]/g, '');
  const isValid = sanitizedNumber.length === 10;

  const onSubmit = async () => {
    if (!isValid) return;

    setIsSubmitting(true);

    router.push(`/verify/${sanitizedNumber}`);

    setIsSubmitting(false);
  };

  return (
    <div className="flex flex-col items-center justify-center w-screen h-screen space-y-12 font-sans antialiased select-none">
      <Card
        emoji="🔑"
        title="Sign in with your mobile number"
        subtitle="You'll receive a unqiue Authmoji sequence to sign in"
      >
        <div className="mt-8 w-72">
          <input
            type="tel"
            id="phone"
            name="phone"
            pattern="[0-9]{3}-[0-9]{3}-[0-9]{4}"
            placeholder="555-555-5555"
            required
            autoFocus
            className={cn(
              'shadow appearance-none border rounded w-full p-4 text-grey-darker leading-tight focus:outline-none',
              {
                'ring ring-green-400 focus:ring-green-400': isValid,
                'focus:ring focus:ring-indigo-400': !isValid,
              },
            )}
            value={phoneNumber}
            onChange={e => {
              setPhoneNumber(e.currentTarget.value);
            }}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                onSubmit();
              }
            }}
          />
        </div>

        <Button className="mt-6" disabled={!isValid || isSubmitting} onClick={onSubmit}>
          {isSubmitting ? 'Sending...' : 'Submit'}
        </Button>
      </Card>
    </div>
  );
}

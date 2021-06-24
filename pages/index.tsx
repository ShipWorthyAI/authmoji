import cn from 'clsx';
import { GetServerSidePropsContext } from 'next';
import { useRouter } from 'next/router';
import * as React from 'react';

import { Button } from '../components/Button';
import { Card } from '../components/Card';

export async function getServerSideProps(context: GetServerSidePropsContext) {
  // If we're already logged in, just go to the dashboard
  const token = context.req.cookies.authmojiToken;
  if (token) {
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
  const [error, setError] = React.useState('');
  const [phoneNumber, setPhoneNumber] = React.useState('');
  const sanitizedNumber = phoneNumber.replace(/[^0-9]/g, '');
  const isValid = sanitizedNumber.length === 10;

  const onSubmit = async () => {
    console.log('Submit', sanitizedNumber);
    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/sequence/${sanitizedNumber}`, { method: 'put' });
      if (response.ok) {
        router.push(`/verify/${sanitizedNumber}`);
      } else {
        const data = await response.json();
        setError(data.message);
      }
    } catch (error) {
      setError(error.message);
    }

    setIsSubmitting(false);
  };

  return (
    <div className="flex flex-col items-center justify-center w-screen h-screen space-y-12 font-sans antialiased select-none">
      <Card emoji="🔑" title="Enter your phone number" subtitle="You'll receive a text">
        <div className="mt-8 w-72">
          <input
            type="tel"
            id="phone"
            name="phone"
            pattern="[0-9]{3}-[0-9]{3}-[0-9]{4}"
            placeholder="xxx-xxx-xxxx"
            required
            autoFocus
            className={cn(
              'shadow appearance-none border rounded w-full p-4 text-grey-darker leading-tight focus:outline-none',
              {
                'ring ring-green-400 focus:ring-green-400': isValid,
                'focus:ring focus:ring-blue-400': !isValid,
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

        {error && <div className="mt-6 text-red-500">{error}</div>}

        <Button className="mt-6" disabled={!isValid || isSubmitting} onClick={onSubmit}>
          {isSubmitting ? 'Sending...' : 'Submit'}
        </Button>
      </Card>
    </div>
  );
}

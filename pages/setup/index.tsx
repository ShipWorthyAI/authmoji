import cn from 'clsx';
import { GetServerSidePropsContext } from 'next';
import { useRouter } from 'next/router';
import * as React from 'react';

import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { getAccountByOwner } from '../../lib/accounts';
import { isEmailValid } from '../../lib/email';
import { JWT_TOKEN_NAME, verifyTokenCookie } from '../../lib/jwt';

export async function getServerSideProps(context: GetServerSidePropsContext) {
  const decodedToken = verifyTokenCookie(context);
  if (!decodedToken) {
    return {
      redirect: {
        destination: '/',
        permanent: false,
      },
    };
  }

  const account = await getAccountByOwner(decodedToken.userId);
  if (account) {
    return {
      redirect: {
        destination: '/dashboard',
        permanent: false,
      },
    };
  }

  const token = context.req.cookies[JWT_TOKEN_NAME];

  return {
    props: {
      token,
    },
  };
}

export default function SetupAccountPage({ token }: { token: string }) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [accountName, setAccountName] = React.useState('');
  const [accountDomain, setAccountDomain] = React.useState('');
  const isValidEmail = email && isEmailValid(email);
  const isValid = isValidEmail && accountName && accountDomain;

  const onSubmit = async () => {
    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/accounts`, {
        method: 'post',
        body: JSON.stringify({
          email,
          name: accountName,
          domain: accountDomain,
        }),
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        router.push('/dashboard');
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
      <Card emoji="🏁" title="Create Account" subtitle="Provide your company name, email, and domain">
        <div className="mt-8 w-72">
          <input
            type="text"
            id="name"
            name="name"
            autoComplete="organization"
            placeholder="Company name"
            className={cn(
              'shadow appearance-none border rounded w-full p-4 text-grey-darker leading-tight focus:outline-none',
              {
                'focus:ring focus:ring-green-400': accountName,
                'focus:ring focus:ring-indigo-400': !accountName,
              },
            )}
            required
            value={accountName}
            onChange={e => {
              setAccountName(e.currentTarget.value);
            }}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                onSubmit();
              }
            }}
            autoFocus
          />

          <input
            type="email"
            id="email"
            name="email"
            autoComplete="email"
            placeholder="Email"
            className={cn(
              'shadow appearance-none border rounded w-full p-4 text-grey-darker leading-tight focus:outline-none mt-6',
              {
                'focus:ring focus:ring-green-400': isValidEmail,
                'focus:ring focus:ring-indigo-400': !isValidEmail,
              },
            )}
            required
            value={email}
            onChange={e => {
              setEmail(e.currentTarget.value);
            }}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                onSubmit();
              }
            }}
          />

          <input
            type="text"
            id="domain"
            name="domain"
            placeholder="Domain (www.example.com)"
            className={cn(
              'shadow appearance-none border rounded w-full p-4 text-grey-darker leading-tight focus:outline-none mt-6',
              {
                'focus:ring focus:ring-green-400': accountDomain,
                'focus:ring focus:ring-indigo-400': !accountDomain,
              },
            )}
            required
            value={accountDomain}
            onChange={e => {
              setAccountDomain(e.currentTarget.value);
            }}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                onSubmit();
              }
            }}
          />
        </div>

        {error && <div className="mt-6 text-red-500">{error}</div>}

        <Button className="mt-6" disabled={!isValid} onClick={onSubmit}>
          {isSubmitting ? 'Creating...' : 'Create'}
        </Button>
      </Card>
    </div>
  );
}

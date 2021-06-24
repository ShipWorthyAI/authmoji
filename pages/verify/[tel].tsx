import cn from 'clsx';
import { GetServerSidePropsContext } from 'next';
import { useRouter } from 'next/router';
import * as React from 'react';

import { Button } from '../../components/Button';
import { Card } from '../../components/Card';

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

  const tel = context.params.tel;
  const res = await fetch(`${process.env.HOST}/api/sequence/${tel}`, { method: 'put' });
  const data = await res.json();

  if (!res.ok || !data || !data.sequence.length || !data.attempts_remaining) {
    return {
      redirect: {
        destination: '/',
        permanent: false,
      },
    };
  }

  return {
    props: {
      tel,
      sequence: data.sequence || '',
      answerLength: data.answer_length,
      attempts: data.attempts,
      attemptsRemaining: data.attempts_remaining,
    },
  };
}

export default function VerifyPage({ tel, sequence, answerLength, attempts, attemptsRemaining }) {
  const router = useRouter();
  const [emojis, setEmojis] = React.useState(sequence.split(','));
  const [selectedEmojis, setSelectedEmojis] = React.useState([]);
  const [error, setError] = React.useState(
    attempts ? `${attemptsRemaining} attempt${attemptsRemaining === 1 ? '' : 's'} remaining` : '',
  );
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isMaxAttempts, setIsMaxAttempts] = React.useState(false);

  const onSubmit = async () => {
    setIsSubmitting(true);
    console.log('Submit', selectedEmojis);

    try {
      const res = await fetch(`/api/verify/${tel}`, {
        method: 'POST',
        body: JSON.stringify({
          sequence: selectedEmojis.join(','),
        }),
      });
      const data = await res.json();

      if (res.ok) {
        setError('');

        router.push('/dashboard');
      } else {
        setSelectedEmojis([]);

        if (data.code === 'MAX_ATTEMPTS') {
          setError('');
          setIsMaxAttempts(true);
        } else {
          setError(data.message);
        }
      }
    } catch (error) {
      setSelectedEmojis([]);
      setError(error.message);
    }
    setIsSubmitting(false);
  };

  const handleResendCode = async () => {
    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/sequence/${tel}`, { method: 'put' });
      const data = await response.json();
      if (response.ok) {
        setError('');
        setEmojis(data.sequence.split(','));
        setIsMaxAttempts(false);
      } else {
        setError(data.message);
      }
    } catch (error) {
      console.error(error);
      setError(error.message);
    }

    setIsSubmitting(false);
  };

  return (
    <div className="flex flex-col items-center justify-center w-screen h-screen space-y-12 font-sans antialiased select-none">
      <Card emoji="🔑" title="Two-Step Authentication" subtitle="Tap the emojis in the order they were texted to you.">
        {isMaxAttempts ? (
          <div className="p-5 mt-8 text-center border w-72 bg-red-50 rounded-xl">
            <div className="text-5xl">🚫</div>
            <div className="mt-2 text-sm">
              <div>Too many attempts.</div>
              <div>Request a new sequence.</div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-4 mt-8 w-72">
            {emojis.map((emoji, key) => {
              return (
                <div
                  key={key}
                  className={cn(
                    'h-16 w-16 flex items-center justify-center rounded-xl text-4xl border cursor-pointer focus:outline-none relative overflow-hidden',
                    {
                      'ring ring-blue-400 border-blue-500': selectedEmojis.includes(emoji),
                    },
                  )}
                  onClick={() => {
                    if (selectedEmojis.includes(emoji)) {
                      // Only unselect if it's the last selected one
                      if (selectedEmojis.indexOf(emoji) === selectedEmojis.length - 1) {
                        setSelectedEmojis(selectedEmojis.filter(e => e !== emoji));
                      }
                    } else if (selectedEmojis.length < answerLength) {
                      setSelectedEmojis(selectedEmojis.concat(emoji));
                    }
                  }}
                >
                  <div>{emoji}</div>

                  {selectedEmojis.includes(emoji) && (
                    <div className="absolute w-6 h-6 pb-1 pr-1 text-sm font-bold text-center text-white bg-blue-500 rounded -bottom-1 -right-1">
                      {selectedEmojis.indexOf(emoji) + 1}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {error && <div className="mt-6 text-red-500">{error}</div>}

        {isMaxAttempts ? (
          <Button className="mt-6" disabled={isSubmitting} onClick={handleResendCode}>
            {isSubmitting ? 'Sending...' : 'Send new code'}
          </Button>
        ) : (
          <Button className="mt-6" disabled={selectedEmojis.length !== answerLength || isSubmitting} onClick={onSubmit}>
            {isSubmitting ? 'Submitting...' : 'Submit'}
          </Button>
        )}
      </Card>

      <div className="text-gray-400 cursor-pointer" onClick={() => router.push('/')}>
        Resend
      </div>
    </div>
  );
}

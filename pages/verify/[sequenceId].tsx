import { Account, EmojiSequence, EmojiSequenceStatus } from '@prisma/client';
import cn from 'clsx';
import { GetServerSidePropsContext } from 'next';
import { useRouter } from 'next/router';
import * as React from 'react';

import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { getAttemptsRemaining } from '../../lib/emojiSequence';
import prisma from '../../lib/prisma';
import { getURL } from '../../lib/url';

export async function getServerSideProps(context: GetServerSidePropsContext) {
  const sequenceId =
    typeof context.query.sequenceId === 'string' ? context.query.sequenceId : context.query.sequenceId[0];

  const maybePhoneNumber = parseInt(sequenceId);
  if (!isNaN(maybePhoneNumber)) {
    const response = await fetch(`${getURL()}/api/sequence/${sequenceId}`, {
      method: 'post',
      headers: { authorization: process.env.AUTHMOJI_SECRET },
    });

    if (response.ok) {
      const props = await response.json();
      return {
        redirect: {
          destination: `/verify/${props.sequenceId}`,
          permanent: false,
        },
      };
    } else {
      return {
        redirect: {
          destination: '/',
          permanent: false,
        },
      };
    }
  }

  let emojiSequence: EmojiSequence;

  try {
    emojiSequence = await prisma.emojiSequence.findUnique({
      where: { id: sequenceId },
    });
  } catch (error) {
    console.error('verify/[sequenceId].tsx > getServerSideProps > emojiSequence', error);
  }

  if (!emojiSequence) {
    return {
      redirect: {
        destination: '/',
        permanent: false,
      },
    };
  }

  if (emojiSequence.status !== EmojiSequenceStatus.PENDING) {
    if (emojiSequence.accountId) {
      try {
        const account = await prisma.account.findUnique({
          where: { id: emojiSequence.accountId },
        });

        return {
          redirect: {
            destination: 'https://' + account.domain + '/' + (account.callbackUrl || 'callback'),
            permanent: true,
          },
        };
      } catch (error) {
        console.error('verify/[sequenceId].tsx > getServerSideProps > account', error);

        return {
          redirect: {
            destination: '/',
            permanent: false,
          },
        };
      }
    } else {
      return {
        redirect: {
          destination: '/',
          permanent: false,
        },
      };
    }
  }

  const attemptsRemaining = getAttemptsRemaining(emojiSequence);

  return {
    props: {
      sequenceId: emojiSequence.id,
      sequence: emojiSequence.sequence,
      answerLength: emojiSequence.answer_length,
      attempts: emojiSequence.attempts,
      attemptsRemaining,
      tel: emojiSequence.tel,
    },
  };
}

export default function VerifyPage({ sequenceId, sequence, answerLength, attempts, attemptsRemaining, tel }) {
  const router = useRouter();
  const [emojis, setEmojis] = React.useState(sequence.split(','));
  const [selectedEmojis, setSelectedEmojis] = React.useState([]);
  const [error, setError] = React.useState(
    attempts ? `${attemptsRemaining} attempt${attemptsRemaining === 1 ? '' : 's'} remaining` : '',
  );
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isMaxAttempts, setIsMaxAttempts] = React.useState(!attemptsRemaining);

  const onSubmit = async () => {
    setIsSubmitting(true);

    try {
      const res = await fetch(`/api/verify/${sequenceId}`, {
        method: 'PUT',
        body: JSON.stringify({
          sequence: selectedEmojis.join(','),
        }),
      });
      const data = await res.json();

      if (res.ok) {
        setError('');

        if (data.redirect) {
          window.location.href = data.redirect;
        } else {
          router.push('/dashboard');
        }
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
    // TODO: Handle re-sending codes for account id or redirect back to callback url
    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/sequence/${tel}`, { method: 'post' });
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
      <Card emoji="🔑" title="Check your mobile phone" subtitle="Tap the emojis in the order they were texted to you.">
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
                      'ring ring-indigo-400 border-indigo-500': selectedEmojis.includes(emoji),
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
                    <div className="absolute w-6 h-6 pb-1 pr-1 text-sm font-bold text-center text-white bg-indigo-500 rounded -bottom-1 -right-1">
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

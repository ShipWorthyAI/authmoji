import cn from 'clsx';
import { useRouter } from 'next/router';
import * as React from 'react';

import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { useGetSequence, useVerifySequence } from '../../hooks/sequences';

export default function VerifyPage() {
  const router = useRouter();
  const sequenceId = router.query.sequenceId as string;
  const [selectedEmojis, setSelectedEmojis] = React.useState([]);
  const { data: emojiSequence, isLoading } = useGetSequence({ sequence_id: sequenceId });
  const verifySequence = useVerifySequence();

  if (isLoading) {
    // TODO: Loading UI
    return (
      <div className="flex flex-col items-center justify-center w-screen h-screen space-y-12 font-sans antialiased select-none">
        Loading...
      </div>
    );
  }

  if (!emojiSequence) {
    // TODO: Not Found UI or redirect back to referrer?
    return (
      <div className="flex flex-col items-center justify-center w-screen h-screen space-y-12 font-sans antialiased select-none">
        Not Found
      </div>
    );
  }

  const emojis = emojiSequence.sequence.split(',');
  const isDisabled = !emojiSequence.attempts_remaining || verifySequence.isLoading;

  const onSubmit = () => {
    if (isDisabled) return;

    verifySequence.mutate(
      { sequence_id: sequenceId, emojis: selectedEmojis.join(',') },
      {
        onSuccess: ({ callback_url }) => {
          if (callback_url) {
            window.location.href = callback_url;
          } else {
            router.replace('/');
          }
        },
      },
    );
  };

  return (
    <div className="flex flex-col items-center justify-center w-screen h-screen space-y-12 font-sans antialiased select-none">
      <Card emoji="🔑" title="Check your mobile phone" subtitle="Tap the emojis in the order they were texted to you.">
        {!emojiSequence.attempts_remaining ? (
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
                    } else {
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

        <input
          className="h-0"
          id="one-time-code"
          autoComplete="one-time-code"
          value={selectedEmojis.join('')}
          onChange={e => {
            setSelectedEmojis(e.currentTarget.value.replace(/[\u0000-\u00ff]/g, '').split(''));
          }}
          autoFocus={true}
          ref={input => input && input.focus()}
        />

        {emojiSequence.attempts_remaining > 0 && verifySequence.error && (
          <div className="mt-6 text-red-500">{verifySequence.error.message}</div>
        )}

        <Button className="mt-6" disabled={isDisabled} onClick={onSubmit}>
          {verifySequence.isLoading ? 'Submitting...' : 'Submit'}
        </Button>
      </Card>
    </div>
  );
}

import cn from 'clsx';
import { useRouter } from 'next/router';
import * as React from 'react';

import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { useGetSequence, useVerifySequence } from '../../hooks/sequences';
import { emojis as allEmojis, generateEmojis } from '../../lib/emojis';

export default function VerifyPage() {
  const router = useRouter();
  const sequenceId = router.query.sequenceId as string;
  const { data: emojiSequence, isLoading, isFetched } = useGetSequence({ sequence_id: sequenceId });

  if (isLoading || !isFetched) {
    return <Loading />;
  }

  if (!emojiSequence || emojiSequence.status === 'COMPLETED') {
    return (
      <PageContainer>
        <div className="flex flex-col justify-center h-48 p-5 mt-8 text-center border bg-red-50 rounded-xl w-72">
          <div className="text-5xl">⌛</div>
          <div className="mt-2 text-sm">
            <div>Authmoji sequence has expired.</div>
            <div>Request a new sequence.</div>
          </div>
        </div>
      </PageContainer>
    );
  }

  if (emojiSequence && (!emojiSequence.attempts_remaining || emojiSequence.status === 'FAILED')) {
    return (
      <PageContainer>
        <div className="flex flex-col justify-center h-48 p-5 mt-8 text-center border bg-red-50 rounded-xl w-72">
          <div className="text-5xl">🚫</div>
          <div className="mt-2 text-sm">
            <div>Too many attempts.</div>
            <div>Request a new sequence.</div>
          </div>
        </div>
      </PageContainer>
    );
  }

  return <Verify emojiSequence={emojiSequence} />;
}

const PageContainer: React.FC<{ loading?: boolean; onClick?: any }> = ({ children, loading, onClick }) => {
  return (
    <div
      className="flex flex-col items-center justify-center w-screen h-screen space-y-12 font-sans antialiased select-none"
      onClick={onClick}
    >
      <Card
        emoji="🔑"
        title="Check your mobile phone"
        subtitle="Tap the emojis in the order they were texted to you."
        loading={loading}
      >
        {children}
      </Card>
    </div>
  );
};

const Verify = ({ emojiSequence }: { emojiSequence: ServiceSequences.EmojiSequence }) => {
  const router = useRouter();
  const [selectedEmojis, setSelectedEmojis] = React.useState([]);
  const verifySequence = useVerifySequence();
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  const emojis = emojiSequence?.sequence.split(',') || [];
  const isDisabled =
    !emojiSequence?.attempts_remaining ||
    verifySequence.isLoading ||
    verifySequence.isSuccess ||
    !selectedEmojis.length;

  const onSubmit = () => {
    if (isDisabled) return;

    verifySequence.mutate(
      { sequence_id: emojiSequence.sequence_id, emojis: selectedEmojis.join(',') },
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
    <PageContainer onClick={() => inputRef.current?.focus()}>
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
              onClick={e => {
                if (selectedEmojis.includes(emoji)) {
                  // Only unselect if it's the last selected one
                  if (selectedEmojis.indexOf(emoji) === selectedEmojis.length - 1) {
                    setSelectedEmojis(selectedEmojis.filter(e => e !== emoji));
                  }
                } else {
                  setSelectedEmojis([...selectedEmojis, emoji]);
                }

                if (inputRef.current) {
                  inputRef.current.focus();
                }

                const elem = e.currentTarget;

                // On mobile, always make sure the buttons are in view
                setTimeout(() => {
                  if (elem && 'scrollIntoView' in elem) {
                    elem.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'smooth' });
                  }
                }, 600);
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

      <input
        type="text"
        autoComplete="one-time-code"
        autoFocus
        defaultValue={''}
        style={{
          clip: 'rect(1px, 1px, 1px, 1px)',
          clipPath: 'inset(50%)',
          height: '1px',
          width: '1px',
          overflow: 'hidden',
          padding: 0,
        }}
        onChange={e => {
          if (e.currentTarget.value === '' || e.currentTarget.value === selectedEmojis.join('')) return;

          // Only select emojis that are in the sequence
          const inputVal = [...e.currentTarget.value];
          const last = [inputVal[inputVal.length - 1]].filter(emoji => emojis.includes(emoji));

          // Ensure emoji is only selected once
          const uniqueEmojis = [...new Set([...selectedEmojis, ...last])];
          setSelectedEmojis(uniqueEmojis);
        }}
        ref={inputRef}
      />

      {emojiSequence?.attempts_remaining > 0 && verifySequence.error && (
        <div className="mt-6 text-red-500">{verifySequence.error.message}</div>
      )}

      <Button className="mt-6" disabled={isDisabled} onClick={onSubmit}>
        {verifySequence.isLoading ? 'Submitting...' : 'Submit'}
      </Button>
    </PageContainer>
  );
};

const Loading = () => {
  const [emojis, setEmojis] = React.useState<string[]>(allEmojis.slice(0, 8));

  React.useEffect(() => {
    const interval = setInterval(() => {
      setEmojis(generateEmojis());
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  return (
    <PageContainer loading>
      <div className="grid grid-cols-4 gap-4 mt-8 w-72">
        {emojis.map((emoji, key) => {
          return (
            <div
              key={key}
              className={cn(
                'h-16 w-16 flex items-center justify-center rounded-xl text-4xl border cursor-not-allowed focus:outline-none relative overflow-hidden',
              )}
            >
              <div className="animate-pulse opacity-10">{emoji}</div>
            </div>
          );
        })}
      </div>

      <Button className="mt-6" disabled onClick={() => undefined}>
        Submit
      </Button>
    </PageContainer>
  );
};

import { useRouter } from 'next/router';
import * as React from 'react';
import { useQuery } from 'react-query';

import { Card } from '../../components/Card';
import { fetchWithToken } from '../../lib/fetchWithToken';

export default function LogoutPage() {
  const router = useRouter();
  const { data } = useQuery<{ code: string }>(['/api/logout'], fetchWithToken);

  React.useEffect(() => {
    if (data && data.code === 'SUCCESS') {
      setTimeout(() => {
        router.replace('/');
      }, 2000);
    }
  }, [data, router]);

  return (
    <div className="flex flex-col items-center justify-center w-screen h-screen space-y-12 font-sans antialiased select-none">
      <Card emoji="👋" title="Logging Out" subtitle="" emojiClassname="animate-bounce">
        <div className="mt-8 text-center w-72">See you again soon!</div>
      </Card>
    </div>
  );
}

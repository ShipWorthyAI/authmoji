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
      router.replace('/');
    }
  }, [data, router]);

  return (
    <div className="flex flex-col items-center justify-center w-screen h-screen space-y-12 font-sans antialiased select-none">
      <Card emoji="👋" title="Logging out" subtitle="">
        <div className="mt-8 w-72">Have a nice day!</div>
      </Card>
    </div>
  );
}

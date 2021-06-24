import { useRouter } from 'next/router';
import * as React from 'react';
import useSWR from 'swr';

import { Card } from '../../components/Card';

export default function LogoutPage() {
  const router = useRouter();
  const { data } = useSWR('/api/logout');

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

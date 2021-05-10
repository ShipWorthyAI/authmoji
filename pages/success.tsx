import { useRouter } from 'next/router';
import * as React from 'react';

import { Card } from '../components/Card';

export default function IndexPage() {
  const router = useRouter();

  return (
    <div className="h-screen w-screen flex flex-col items-center justify-center space-y-12 select-none font-sans antialiased">
      <Card emoji="✅" title="Success!"></Card>

      <div className="text-gray-400 cursor-pointer" onClick={() => router.push('/')}>
        Resend
      </div>
    </div>
  );
}

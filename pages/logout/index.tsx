import * as React from 'react';
import { Card } from '../../components/Card';

export default function LogoutPage() {
  return (
    <div className="flex flex-col items-center justify-center w-screen h-screen space-y-12 font-sans antialiased select-none">
      <Card emoji="👋" title="Logging out" subtitle="">
        <div className="mt-8 w-72">Have a nice day!</div>
      </Card>
    </div>
  );
}

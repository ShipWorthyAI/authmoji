import { VerifyClient } from "./VerifyClient";

export default async function VerifyPage({
  params,
}: {
  params: Promise<{ sequenceId: string }>;
}) {
  const { sequenceId } = await params;

  return <VerifyClient sequenceId={sequenceId} />;
}

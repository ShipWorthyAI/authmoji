import { NextResponse } from "next/server";

import { METHOD_NOT_ALLOWED } from "@/lib/errors";

export function GET() {
  return NextResponse.json(METHOD_NOT_ALLOWED, { status: 405 });
}

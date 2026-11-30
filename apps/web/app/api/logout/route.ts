import { NextResponse } from "next/server";

import { auth } from "@/lib/better-auth";
import { SUCCESS } from "@/lib/errors";

async function handleLogout(request: Request) {
  try {
    await auth.api.signOut({ headers: request.headers });
  } catch {
    // Proceed even if there is no active session
  }
  return NextResponse.json(SUCCESS, { status: 200 });
}

export function GET(request: Request) {
  return handleLogout(request);
}

export function POST(request: Request) {
  return handleLogout(request);
}

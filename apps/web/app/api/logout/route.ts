import { NextResponse } from "next/server";

import { SUCCESS } from "@/lib/errors";
import { clearAuthCookie } from "@/lib/jwt";

function handleLogout() {
  const response = NextResponse.json(SUCCESS, { status: 200 });
  clearAuthCookie(response);
  return response;
}

export function GET() {
  return handleLogout();
}

export function POST() {
  return handleLogout();
}

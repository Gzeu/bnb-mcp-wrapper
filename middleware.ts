import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

export const config = { matcher: ["/api/v1/:path*"] };

export function middleware(req: NextRequest) {
  if (req.method === "OPTIONS") return NextResponse.next();
  
  const apiKey = req.headers.get("x-api-key") || req.nextUrl.searchParams.get("apiKey") || process.env.PUBLIC_API_KEY;
  if (!apiKey) {
    return new NextResponse(JSON.stringify({ error: "Missing X-API-Key" }), {
      status: 401,
      headers: { "content-type": "application/json" }
    });
  }
  
  return NextResponse.next();
}
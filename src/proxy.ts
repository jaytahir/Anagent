import { NextRequest, NextResponse } from "next/server";

// Gates /admin behind HTTP Basic Auth. Set ADMIN_USER / ADMIN_PASSWORD in
// the project env — unset means /admin is unreachable (fails closed)
// rather than open.
export function proxy(req: NextRequest) {
  const user = process.env.ADMIN_USER;
  const password = process.env.ADMIN_PASSWORD;

  if (!user || !password) {
    return new NextResponse("Admin console is not configured.", { status: 503 });
  }

  const auth = req.headers.get("authorization");
  const expected = "Basic " + Buffer.from(`${user}:${password}`).toString("base64");

  if (auth !== expected) {
    return new NextResponse("Authentication required.", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="Anagent admin"' },
    });
  }

  return NextResponse.next();
}

export const config = {
  matcher: "/admin/:path*",
};

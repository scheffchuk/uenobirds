import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { getConvexAuthNextjs } from "./lib/auth/server";
import { routing } from "./i18n/routing";
import { seasonCanonicalLocation } from "./lib/season/canonicalize";
import {
  requiresConvexAuthMiddleware,
  requiresI18nMiddleware,
} from "./lib/proxy/path-scope";

const handleI18nRouting = createMiddleware(routing);

let cachedAuthProxy: ((request: NextRequest) => Promise<NextResponse>) | null =
  null;
function handleAuthRoutes(request: NextRequest): Promise<NextResponse> {
  if (!cachedAuthProxy) {
    cachedAuthProxy = getConvexAuthNextjs().convexAuthNextjsProxy();
  }
  return cachedAuthProxy(request);
}

function copyCookies(from: Response, to: NextResponse) {
  const cookies =
    typeof from.headers.getSetCookie === "function"
      ? from.headers.getSetCookie()
      : [];
  for (const cookie of cookies) {
    to.headers.append("set-cookie", cookie);
  }
}

function applySeasonCanonical(
  request: NextRequest,
  i18nResponse: Response,
): Response {
  const location = i18nResponse.headers.get("location");
  const target = location
    ? new URL(location, request.url)
    : new URL(request.url);
  const canonical = seasonCanonicalLocation(target);
  if (!canonical) return i18nResponse;

  if (location) {
    const next = NextResponse.redirect(canonical, {
      status: i18nResponse.status === 308 ? 307 : i18nResponse.status || 307,
    });
    copyCookies(i18nResponse, next);
    return next;
  }

  const redirect = NextResponse.redirect(canonical, 307);
  copyCookies(i18nResponse, redirect);
  return redirect;
}

export default async function proxy(request: NextRequest) {
  if (requiresConvexAuthMiddleware(request.nextUrl.pathname)) {
    return handleAuthRoutes(request);
  }
  if (!requiresI18nMiddleware(request.nextUrl.pathname)) {
    return NextResponse.next();
  }
  const i18nResponse = await handleI18nRouting(request);
  return applySeasonCanonical(request, i18nResponse);
}

export const config = {
  matcher: ["/((?!.*\\..*|_next).*)", "/", "/(api|trpc)(.*)"],
};

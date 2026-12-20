import { setupConvexAuthServer } from "@convex-dev/auth/ssr";
import { setupConvexAuthNextjs } from "@convex-dev/auth/ssr/nextjs";
import { api } from "../../../convex/_generated/api";

function requireConvexUrl(): string {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!url) {
    throw new Error("NEXT_PUBLIC_CONVEX_URL is not set");
  }
  return url;
}

let cachedAuthServer: ReturnType<typeof setupConvexAuthServer> | null = null;
let cachedAuthNextjs: ReturnType<typeof setupConvexAuthNextjs> | null = null;

/** Lazy-initialized SSR auth handlers (safe to import without NEXT_PUBLIC_CONVEX_URL at build time). */
export function getConvexAuthServer() {
  if (!cachedAuthServer) {
    cachedAuthServer = setupConvexAuthServer({
      convexUrl: requireConvexUrl(),
      refreshSession: api.auth.refreshSession,
      signOut: api.auth.signOut,
      signIn: [api.auth.completeSignInWithGithub],
      cookieOptions: {
        secure: process.env.NODE_ENV === "production",
      },
    });
  }
  return cachedAuthServer;
}

/** Lazy-initialized Next.js SSR auth bindings (proxy + Server Provider). */
export function getConvexAuthNextjs() {
  if (!cachedAuthNextjs) {
    cachedAuthNextjs = setupConvexAuthNextjs({
      convexUrl: requireConvexUrl(),
      refreshSession: api.auth.refreshSession,
      isAuthenticated: api.auth.isAuthenticated,
    });
  }
  return cachedAuthNextjs;
}

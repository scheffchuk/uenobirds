import { setupConvexAuth } from "@convex-dev/auth/server";
import { setupGithub } from "@convex-dev/auth/methods/github/server";
import { components, internal } from "./_generated/api";

function resolveAllowedRedirectOrigins(): string[] {
  const origins = new Set<string>(["http://localhost:3000"]);
  const siteUrl = process.env.SITE_URL?.trim();
  if (siteUrl) {
    try {
      origins.add(new URL(siteUrl).origin);
    } catch {
      // Ignore malformed SITE_URL during static analysis.
    }
  }
  return [...origins];
}

const auth = setupConvexAuth({
  component: components.auth,
});

export const { signOut, refreshSession, isAuthenticated } = auth;

export const { startSignInWithGithub, completeSignInWithGithub } = setupGithub(
  auth,
  {
    component: components.authGithub,
    allowedRedirectOrigins: resolveAllowedRedirectOrigins(),
  },
).attachUserCallbacks({
  createUser: internal.users.createUserGithub,
  onSignIn: internal.users.onSignInGithub,
});

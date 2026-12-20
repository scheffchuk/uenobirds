import { v } from "convex/values";
import { vGithubProfile } from "@convex-dev/auth/methods/github/server";
import { internalMutation } from "./functions";

export const createUserGithub = internalMutation({
  args: {
    method: v.object({
      name: v.literal("github"),
      profile: vGithubProfile,
    }),
  },
  returns: v.id("users"),
  handler: async (ctx, { method }) => {
    const { profile } = method;
    return await ctx.db.insert("users", {
      githubId: profile.id,
      login: profile.login,
      name: profile.name,
      email: profile.email,
      avatarUrl: profile.avatarUrl,
    });
  },
});

export const onSignInGithub = internalMutation({
  args: {
    method: v.object({
      name: v.literal("github"),
      profile: vGithubProfile,
    }),
    userId: v.id("users"),
  },
  returns: v.null(),
  handler: async (ctx, { method, userId }) => {
    const { profile } = method;
    await ctx.db.patch("users", userId, {
      githubId: profile.id,
      login: profile.login,
      name: profile.name,
      email: profile.email,
      avatarUrl: profile.avatarUrl,
    });
    return null;
  },
});

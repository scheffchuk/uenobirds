import { getConvexAuthServer } from "@/lib/auth/server";

export async function POST(request: Request) {
  return getConvexAuthServer().convexProxyHandler(request);
}

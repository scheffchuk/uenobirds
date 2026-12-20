import type { Metadata } from "next";
import { connection } from "next/server";
import { getConvexAuthNextjs } from "@/lib/auth/server";
import { RootShell } from "@/components/site/RootShell";

export const metadata: Metadata = {
  title: "Birds in Ueno · Admin",
  description: "Admin for the Ueno Park bird guide.",
  appleWebApp: {
    title: "Birds in Ueno",
  },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  const { ConvexAuthNextjsServerProvider } = getConvexAuthNextjs();
  return (
    <RootShell lang="en">
      <ConvexAuthNextjsServerProvider>
        {children}
      </ConvexAuthNextjsServerProvider>
    </RootShell>
  );
}

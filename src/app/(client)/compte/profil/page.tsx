import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileView } from "@/components/dashboard/profile-view";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import { requireClient } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Mon profil" };

export default function ProfilePage() {
  return (
    <Suspense fallback={<PageSkeleton tiles={0} blocks={2} />}>
      <ClientProfile />
    </Suspense>
  );
}

async function ClientProfile() {
  return <ProfileView user={await requireClient("/compte/profil")} />;
}

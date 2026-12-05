import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileView } from "@/components/dashboard/profile-view";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import { requireClient } from "@/lib/auth/session";
import { getShopInfo } from "@/lib/shop";

export const metadata: Metadata = { title: "Mon profil" };

export default function ProfilePage() {
  return (
    <Suspense fallback={<PageSkeleton tiles={0} blocks={2} />}>
      <ClientProfile />
    </Suspense>
  );
}

async function ClientProfile() {
  const [user, shop] = await Promise.all([requireClient("/compte/profil"), getShopInfo()]);
  return <ProfileView user={user} shopPhone={shop.phone} />;
}

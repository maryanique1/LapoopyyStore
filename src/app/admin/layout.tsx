import type { Metadata } from "next";
import { DashboardShell } from "@/components/dashboard/shell";
import { AdminNav, AdminTopbar } from "./_components/admin-frame";

export const metadata: Metadata = {
  title: { default: "Back-office", template: "%s · Back-office Lapoopyy" },
  robots: { index: false, follow: false },
};

// Chaque page vérifie elle-même le rôle (requireAdmin) et la base applique les mêmes règles (RLS).
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <DashboardShell homeHref="/admin" space="Back-office" nav={<AdminNav />} topbar={<AdminTopbar />}>
      {children}
    </DashboardShell>
  );
}

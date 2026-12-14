import { requireAdmin } from "@/features/auth/services/auth-service";
import { ClaimQueue } from "@/features/warranty/components/claim-queue";
import { NotificationList } from "@/features/warranty/components/notification-list";

/** The admin page body. Every admin page checks the role itself, because layouts do not re-render between pages. */
export async function AdminClaims() {
  const user = await requireAdmin("/admin/claims");
  return (
    <div className="flex flex-col gap-6">
      <NotificationList userId={user.id} />
      <ClaimQueue role="admin" />
    </div>
  );
}

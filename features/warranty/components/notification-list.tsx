import Link from "next/link";

import { Button } from "@/components/ui/button";
import { actionLinkStyles } from "@/components/ui/text-link";
import { markNotificationsRead } from "@/features/warranty/claim-actions";
import { getNotifications } from "@/features/warranty/services/claim-service";
import { formatDateTime } from "@/lib/format";

/** Unread notifications of the signed-in staff member (a new warranty claim, for now). Renders nothing when there are none. */
export async function NotificationList({ userId }: { userId: string }) {
  const unread = (await getNotifications(userId)).filter((notification) => !notification.read_at);
  if (unread.length === 0) return null;

  return (
    <section aria-labelledby="notifications-title" className="flex flex-col gap-3 rounded-md border border-accent bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="notifications-title" className="text-lg font-bold">
          Notifikasi baru ({unread.length})
        </h2>
        <form action={markNotificationsRead}>
          <Button type="submit" variant="secondary" size="sm">
            Tandai sudah dibaca
          </Button>
        </form>
      </div>
      <ul className="flex flex-col divide-y divide-border text-sm">
        {unread.map((notification) => (
          <li key={notification.id} className="flex flex-col gap-0.5 py-2">
            <span className="font-semibold">{notification.title}</span>
            {notification.body && <span className="text-muted">{notification.body}</span>}
            <span className="flex flex-wrap items-center gap-x-4 text-xs text-muted tabular-nums">
              {formatDateTime(notification.created_at)} WIB
              {notification.link && (
                <Link href={notification.link} className={actionLinkStyles}>
                  Buka
                </Link>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

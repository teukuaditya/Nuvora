"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Notif = {
  id: string;
  title: string;
  detail: string;
  at: string;
  read?: boolean;
};

function fmtTime(iso: string) {
  try {
    return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function NotificationBell({ businessId, initial }: { businessId: string; initial: Notif[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notif[]>(initial);
  const [toast, setToast] = useState<Notif | null>(null);
  const unread = useMemo(() => items.filter((i) => !i.read).length, [items]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`bookings-notif-${businessId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "bookings", filter: `business_id=eq.${businessId}` },
        (payload) => {
          const row = payload.new as { id?: string; customer_name?: string; starts_at?: string; status?: string };
          const notif: Notif = {
            id: row.id || crypto.randomUUID(),
            title: "Booking baru",
            detail: `${row.customer_name || "Pelanggan"}${row.starts_at ? ` · ${fmtTime(row.starts_at)}` : ""}`,
            at: new Date().toISOString(),
            read: false,
          };
          setItems((prev) => [notif, ...prev].slice(0, 10));
          setToast(notif);
          if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
            new Notification("Booking baru masuk", { body: notif.detail });
          }
          window.setTimeout(() => setToast((current) => (current?.id === notif.id ? null : current)), 4500);
          router.refresh();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [businessId, router]);

  function markRead() {
    setItems((prev) => prev.map((i) => ({ ...i, read: true })));
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) {
            markRead();
            if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
              void Notification.requestPermission();
            }
          }
        }}
        className={`relative inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors hover:bg-stone-50 hover:text-stone-800 dark:hover:bg-surface-alt dark:hover:text-foreground ${unread > 0 ? "text-primary-dark dark:text-primary" : "text-stone-400"}`}
        aria-label="Notifikasi"
      >
        {unread > 0 ? <span className="absolute -right-1 -top-1 inline-flex min-w-5 h-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-background">{unread > 9 ? "9+" : unread}</span> : null}
        <Bell size={20} />
      </button>

      {toast && !open ? (
        <div className="absolute right-0 top-12 z-[60] w-80 rounded-2xl border border-primary/25 bg-white p-4 shadow-2xl ring-1 ring-primary/10 dark:border-primary/30 dark:bg-surface">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-dark dark:text-primary">
              <Bell size={16} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-wider text-primary-dark dark:text-primary">Booking baru masuk</p>
              <p className="mt-1 text-sm font-semibold text-foreground">{toast.detail}</p>
              <p className="mt-2 text-xs text-muted">Cek jadwal untuk detail booking.</p>
            </div>
          </div>
        </div>
      ) : null}

      {open ? (
        <div className="absolute right-0 top-12 z-50 w-80 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xl dark:border-border dark:bg-surface">
          <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3 dark:border-border">
            <p className="text-sm font-bold text-foreground">Notifikasi</p>
            <button type="button" onClick={() => setOpen(false)} className="text-stone-400 hover:text-foreground"><X size={16} /></button>
          </div>
          <div className="max-h-80 overflow-auto">
            {items.length === 0 ? (
              <p className="px-4 py-6 text-sm text-muted">Belum ada notifikasi.</p>
            ) : items.map((n, idx) => (
              <div key={n.id} className={`border-b border-stone-100 px-4 py-3 last:border-0 dark:border-border ${idx === 0 || !n.read ? "bg-primary-soft/40 dark:bg-primary-soft/20" : ""}`}>
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-foreground">{n.title}</p>
                  {idx === 0 ? <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-dark dark:text-primary">Baru</span> : null}
                </div>
                <p className="mt-0.5 text-xs text-muted">{n.detail}</p>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

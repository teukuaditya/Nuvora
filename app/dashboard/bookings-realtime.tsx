"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function BookingsRealtime({ businessId }: { businessId: string }) {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`bookings-refresh-${businessId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bookings", filter: `business_id=eq.${businessId}` },
        () => {
          router.refresh();
        },
      )
      .subscribe();

    // Fallback polling agar data tetap masuk walau realtime belum aktif di Supabase.
    const interval = window.setInterval(() => {
      router.refresh();
    }, 10000);

    return () => {
      window.clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [businessId, router]);

  return null;
}

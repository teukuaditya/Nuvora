import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Penting: jangan hapus getUser() ini; ini menyegarkan sesi auth.
  // Batas waktu agar request tidak menggantung lama saat Supabase tidak terjangkau.
  const getUser = supabase.auth.getUser().catch(() => undefined);
  await Promise.race([
    getUser,
    new Promise<undefined>((resolve) => setTimeout(resolve, 3000)),
  ]);

  return supabaseResponse;
}

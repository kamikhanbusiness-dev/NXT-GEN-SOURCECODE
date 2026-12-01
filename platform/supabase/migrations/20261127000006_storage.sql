-- ============================================================================
-- 0006 Storage buckets (Supabase only; skipped on plain Postgres).
--   quotation-uploads  private: customer photos attached to quote requests.
--                      Written via short-lived signed upload URLs issued by the API,
--                      read via signed download URLs (admins only, through the API).
--   public-media       public: admin-uploaded service images, avatars, section media.
-- No storage.objects policies are granted to anon/authenticated: every access goes through
-- signed URLs minted by the API with the service key, which keeps authorisation in one place.
-- ============================================================================
do $$
begin
  if to_regclass('storage.buckets') is null then
    raise notice 'storage schema not present (plain Postgres): skipping bucket creation';
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values
    ('quotation-uploads', 'quotation-uploads', false, 10485760,
     array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf']),
    ('public-media', 'public-media', true, 5242880,
     array['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml', 'image/avif'])
  on conflict (id) do update
    set public = excluded.public,
        file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;
end $$;

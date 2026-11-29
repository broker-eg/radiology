-- Catalog visibility is the entitlement boundary for both listing and downloading.
-- Free accounts see only Free apps; Pro and admins see the entire catalog.
alter policy apps_select on public.apps
  using (tier = 'free' or (select public.has_pro_access()));

-- A hosted generator can only be read if its catalog row is visible to the caller.
-- Admins also need access to not-yet-linked objects for catalog uploads/upserts.
alter policy app_html_select on storage.objects
  using (
    bucket_id = 'app-html'
    and (
      (select public.is_admin())
      or exists (
        select 1 from public.apps a
        where a.kind = 'integrated' and a.html_path = objects.name
      )
    )
  );

-- Hide inaccessible favorites without deleting them; they reappear after an upgrade.
alter policy favorites_select on public.favorites
  using (
    user_id = (select auth.uid())
    and exists (select 1 from public.apps a where a.id = favorites.app_id)
  );
alter policy favorites_insert on public.favorites
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.apps a where a.id = favorites.app_id)
  );

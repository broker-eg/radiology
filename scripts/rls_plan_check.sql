-- Read-only plan-access regression: validate deployed RLS for every existing account.
-- Return only aggregated role/plan counts; no generator files or account identities.
begin;
create temp table qa_plan_results (
  role text, plan text, catalog_count bigint, pro_catalog_count bigint, downloadable_count bigint
);
do $$
declare
  account record;
  expected_catalog bigint;
  expected_pro bigint;
  expected_html bigint;
  visible_catalog bigint;
  visible_pro bigint;
  visible_html bigint;
  has_pro boolean;
begin
  for account in
    select id, role, plan from public.profiles order by role, plan, id
  loop
    has_pro := account.role = 'admin' or account.plan = 'pro';
    select count(*), count(*) filter (where tier = 'pro') into expected_catalog, expected_pro
      from public.apps where has_pro or tier = 'free';
    select count(*) into expected_html from storage.objects o
      where o.bucket_id = 'app-html' and (
        account.role = 'admin' or exists (
          select 1 from public.apps a where a.kind = 'integrated' and a.html_path = o.name
            and (has_pro or a.tier = 'free')
        )
      );
    set local role authenticated;
    perform set_config('request.jwt.claims', json_build_object('sub', account.id, 'role', 'authenticated')::text, true);
    select count(*), count(*) filter (where tier = 'pro') into visible_catalog, visible_pro from public.apps;
    select count(*) into visible_html from storage.objects where bucket_id = 'app-html';
    reset role;
    if (visible_catalog, visible_pro, visible_html) is distinct from (expected_catalog, expected_pro, expected_html) then
      raise exception 'Catalog/storage access does not match expected plan for %/%', account.role, account.plan;
    end if;
    insert into qa_plan_results values (account.role, account.plan, visible_catalog, visible_pro, visible_html);
  end loop;
end $$;
select role, plan, count(*) as accounts_checked,
  min(catalog_count) as catalog_count, min(pro_catalog_count) as pro_catalog_count,
  min(downloadable_count) as downloadable_count
from qa_plan_results group by role, plan order by role, plan;
rollback;

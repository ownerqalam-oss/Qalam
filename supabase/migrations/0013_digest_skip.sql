-- Lets an admin keep a specific published piece out of the daily digest
-- email. Default is false, so everything still goes out unless an admin
-- opts a piece out.
alter table drafts add column if not exists skip_digest boolean not null default false;

create or replace function set_digest_skip(draft_id bigint, skip boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not is_admin_email(auth.jwt() ->> 'email') then
    raise exception 'not authorized';
  end if;

  update drafts set skip_digest = skip where id = draft_id;
end;
$$;

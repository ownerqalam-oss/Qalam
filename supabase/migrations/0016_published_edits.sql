-- Lets a writer update a piece that's already published, with the update
-- going through review like anything else, but without it counting as a new
-- post: the live piece keeps its published_at (so its place on the
-- dashboard, explore page, journal and digest) and its status. Nothing is
-- shown to readers about it being edited.
--
-- How it works:
--   * The writer's change is saved as a row in draft_edits (status 'pending').
--     The live piece is untouched while it waits.
--   * An admin approves it with approve_draft_edit(), which copies only the
--     title and content onto the live piece. status, published_at and
--     updated_at are never touched, so no "published" notification, digest
--     entry or follower alert is triggered.
--   * Or sends it back with feedback via reject_draft_edit().
--   * A trigger stops anyone but an admin changing a published piece's title
--     or content directly (until now the editor could do that with no review).
--
-- Run this once in the Supabase SQL editor, after 0001-0015.

create table if not exists draft_edits (
  id bigint generated always as identity primary key,
  draft_id bigint not null references drafts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '',
  content text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  feedback text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

-- One pending edit per piece at a time.
create unique index if not exists draft_edits_one_pending
  on draft_edits (draft_id) where status = 'pending';
create index if not exists draft_edits_user_idx on draft_edits (user_id, created_at desc);

alter table draft_edits enable row level security;

drop policy if exists "Read own edits or all as admin" on draft_edits;
create policy "Read own edits or all as admin" on draft_edits
  for select to authenticated
  using (auth.uid() = user_id or is_admin_email(auth.jwt() ->> 'email'));

drop policy if exists "Writers submit edits to their own published pieces" on draft_edits;
create policy "Writers submit edits to their own published pieces" on draft_edits
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and status = 'pending'
    and exists (
      select 1 from drafts d
      where d.id = draft_id and d.user_id = auth.uid() and d.status = 'published'
    )
  );

-- A writer can keep revising an edit that is still pending, never approve it.
drop policy if exists "Writers revise their pending edits" on draft_edits;
create policy "Writers revise their pending edits" on draft_edits
  for update to authenticated
  using (auth.uid() = user_id and status = 'pending')
  with check (auth.uid() = user_id and status = 'pending');

drop policy if exists "Writers withdraw their pending edits" on draft_edits;
create policy "Writers withdraw their pending edits" on draft_edits
  for delete to authenticated
  using (auth.uid() = user_id and status = 'pending');

create or replace function approve_draft_edit(edit_id bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  e draft_edits%rowtype;
begin
  if not is_admin_email(auth.jwt() ->> 'email') then
    raise exception 'not authorized';
  end if;

  select * into e from draft_edits where id = edit_id and status = 'pending';
  if not found then
    raise exception 'no pending edit with that id';
  end if;

  -- Title and content only. status, published_at and updated_at stay as they
  -- were, so the piece keeps its place and nothing re-announces it.
  update drafts set title = e.title, content = e.content where id = e.draft_id;

  update draft_edits set status = 'approved', reviewed_at = now() where id = edit_id;
end;
$$;

create or replace function reject_draft_edit(edit_id bigint, reason text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not is_admin_email(auth.jwt() ->> 'email') then
    raise exception 'not authorized';
  end if;

  update draft_edits
  set status = 'rejected', feedback = reason, reviewed_at = now()
  where id = edit_id and status = 'pending';

  if not found then
    raise exception 'no pending edit with that id';
  end if;
end;
$$;

revoke all on function approve_draft_edit(bigint) from public;
revoke all on function reject_draft_edit(bigint, text) from public;
grant execute on function approve_draft_edit(bigint) to authenticated;
grant execute on function reject_draft_edit(bigint, text) to authenticated;

-- Published pieces can only change title/content through an approved edit.
create or replace function guard_published_content()
returns trigger
language plpgsql
as $$
begin
  if old.status = 'published'
     and new.status = 'published'
     and (new.title is distinct from old.title or new.content is distinct from old.content)
     and auth.uid() is not null
     and not is_admin_email(auth.jwt() ->> 'email') then
    raise exception 'Published pieces can only be changed through an edit that is approved first';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_published_content on drafts;
create trigger guard_published_content
before update on drafts
for each row execute function guard_published_content();

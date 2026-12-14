-- Run once in Supabase: SQL Editor > New query
create table public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('coupon','gift_card')),
  platform text not null check (char_length(platform) <= 40),
  title text not null check (char_length(title) <= 100),
  code text check (char_length(code) <= 200),
  expires_on date,
  created_at timestamptz not null default now()
);
alter table public.items enable row level security;
create policy "own select" on public.items for select using (auth.uid() = user_id);
create policy "own insert" on public.items for insert with check (auth.uid() = user_id);
create policy "own update" on public.items for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own delete" on public.items for delete using (auth.uid() = user_id);

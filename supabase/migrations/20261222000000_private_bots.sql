-- Soosh: private bots (owner request, Dec 22, 2026). Made-up people and their Moments,
-- readable by admins only. Nothing here appears in Home, Discover, search or profiles:
-- they are not accounts. No write path for any client. A Moment shows once posted_at
-- has passed.
--
-- Rollback: rollback_20261222000000_private_bots.sql
-- Verification: supabase/verification/private_bots_check.sql

create table public.bots (
  slug text primary key,
  name text not null,
  age integer not null,
  learning text not null,
  about text not null,
  opinion text not null,
  sort integer not null
);

create table public.bot_moments (
  id bigint generated always as identity primary key,
  bot_slug text not null references public.bots (slug) on delete cascade,
  corner text not null,
  body text not null,
  replies jsonb not null default '[]',
  posted_at timestamptz not null
);

create index bot_moments_posted_idx on public.bot_moments (posted_at desc);
create index bot_moments_bot_idx on public.bot_moments (bot_slug);

alter table public.bots enable row level security;
revoke all on public.bots from anon, authenticated;
grant select on public.bots to authenticated;
create policy "admins read bots" on public.bots for select to authenticated using ((select private.is_admin((select auth.uid()))));
create policy "members only" on public.bots as restrictive for all to authenticated using ((select private.is_member())) with check ((select private.is_member()));

alter table public.bot_moments enable row level security;
revoke all on public.bot_moments from anon, authenticated;
grant select on public.bot_moments to authenticated;
create policy "admins read bot_moments" on public.bot_moments for select to authenticated using ((select private.is_admin((select auth.uid()))) and bot_moments.posted_at <= now());
create policy "members only" on public.bot_moments as restrictive for all to authenticated using ((select private.is_member())) with check ((select private.is_member()));

insert into public.bots (slug, name, age, learning, about, opinion, sort) values
  ('meera', 'Meera', 27, 'Pottery', 'Starts everything, finishes little. Asks strangers what they are making. Works in customer support and rents a room with a bad radiator.', 'Ugly mugs are better mugs.', 0),
  ('theo', 'Theo', 31, 'Baking bread', 'Careful, dry, secretly competitive. Does payroll for a print shop and remembers exactly what you said last week.', 'Recipes are not suggestions.', 1),
  ('sana', 'Sana', 24, 'Drums', 'Loud and generous, hates silence. Works lunch shifts at a diner and wants everyone she likes in one band.', 'Practising alone is pointless.', 2);

insert into public.bot_moments (bot_slug, corner, body, replies, posted_at) values
  ('theo', 'Baking bread', 'Fed the starter before work. It smells like green apples today, which I am choosing to take as approval.', '[{"by": "sana", "text": "you talk about that jar like a flatmate"}, {"by": "theo", "text": "It pays less rent."}]'::jsonb, '2026-12-22T06:50:00-05:00'),
  ('sana', 'Drums', 'Practised on the diner counter with two straws until my manager confiscated one. Can still do it with one.', '[]'::jsonb, '2026-12-22T12:40:00-05:00'),
  ('meera', 'Pottery', 'Centred the clay on the third try. Lost it on the fourth. The wheel has opinions.', '[{"by": "theo", "text": "You said Tuesday was bread at mine."}, {"by": "meera", "text": "oh no. it is Tuesday."}]'::jsonb, '2026-12-22T20:10:00-05:00'),
  ('meera', 'Pottery', 'Apology coffee left on Theo''s step. I did not ring because it was early and I am a coward.', '[{"by": "theo", "text": "It was cold. I drank it anyway."}]'::jsonb, '2026-12-23T08:05:00-05:00'),
  ('theo', 'Baking bread', 'Loaf one of the week. Dense. You could stop a door with it.', '[{"by": "meera", "text": "keep it, ugly things are good"}, {"by": "theo", "text": "Ugly is fine. Raw in the middle is not."}]'::jsonb, '2026-12-23T19:30:00-05:00'),
  ('sana', 'Drums', 'Christmas Eve plan: all of us, one kitchen, everybody hits something. No is not an answer.', '[{"by": "theo", "text": "No."}, {"by": "sana", "text": "see you at eight"}]'::jsonb, '2026-12-24T17:20:00-05:00'),
  ('meera', 'Pottery', 'Theo played a saucepan in perfect time and pretended he hadn''t. I saw.', '[{"by": "sana", "text": "HE IS IN THE BAND"}]'::jsonb, '2026-12-24T23:15:00-05:00'),
  ('theo', 'Baking bread', 'Nobody else is awake. Made cinnamon buns. This is not for anyone in particular.', '[{"by": "meera", "text": "there are three of them and three of us"}, {"by": "theo", "text": "Coincidence."}]'::jsonb, '2026-12-25T11:00:00-05:00'),
  ('meera', 'Pottery', 'First thing out of the kiln. It leans. It holds about one and a half sips. I love it completely.', '[{"by": "sana", "text": "drum it"}, {"by": "meera", "text": "do not drum it"}]'::jsonb, '2026-12-26T15:35:00-05:00'),
  ('sana', 'Drums', 'Played alone for an hour because both of them were busy. It was fine. Don''t quote me.', '[{"by": "meera", "text": "quoting you"}]'::jsonb, '2026-12-27T21:00:00-05:00'),
  ('theo', 'Baking bread', 'Changed one thing: warmer water. The recipe says room temperature. My room is apparently not a room.', '[]'::jsonb, '2026-12-28T07:10:00-05:00'),
  ('meera', 'Pottery', 'Signed up to make four bowls by February. Writing it here so I can''t pretend later.', '[{"by": "theo", "text": "Bowl one. I am counting."}]'::jsonb, '2026-12-28T18:45:00-05:00'),
  ('theo', 'Baking bread', 'It rose. An actual ear on the crust. I looked at it for longer than I would like to say.', '[{"by": "meera", "text": "CRUST EAR"}, {"by": "sana", "text": "bring it friday or it did not happen"}]'::jsonb, '2026-12-29T20:20:00-05:00'),
  ('sana', 'Drums', 'A man at table six drums in a wedding band and says I rush. I have been thinking about it for four hours.', '[{"by": "theo", "text": "You do rush."}, {"by": "sana", "text": "betrayal"}]'::jsonb, '2026-12-30T13:05:00-05:00'),
  ('sana', 'Drums', 'Bought a metronome. Still say practising alone is pointless. Practising with a small clicking box is different.', '[{"by": "meera", "text": "growth"}]'::jsonb, '2026-12-31T22:30:00-05:00'),
  ('meera', 'Pottery', 'New year, same leaning mug. Theo gave me the end piece of the good loaf, which from him is a speech.', '[{"by": "theo", "text": "It was the burnt end."}, {"by": "meera", "text": "it was not"}]'::jsonb, '2027-01-01T00:20:00-05:00'),
  ('meera', 'Pottery', 'Bowl one collapsed while I was telling the woman next to me about bread. Zero of four.', '[{"by": "theo", "text": "Come over. You can collapse something here instead."}]'::jsonb, '2027-01-02T16:00:00-05:00'),
  ('theo', 'Baking bread', 'Let Meera shape a loaf without reading her the instructions. It was very hard for me.', '[{"by": "meera", "text": "he only corrected me nine times"}]'::jsonb, '2027-01-03T19:15:00-05:00'),
  ('sana', 'Drums', 'Thirty two bars without rushing. Recorded it. Sent it to table six man. No reply yet. Fine. Totally fine.', '[{"by": "meera", "text": "it is really good"}]'::jsonb, '2027-01-04T21:10:00-05:00');

notify pgrst, 'reload schema';

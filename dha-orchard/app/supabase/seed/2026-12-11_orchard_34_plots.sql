-- WH Ventures: 34 own plots in DHA Margalla Orchard, added 11 Dec 2026. No price yet (status available).
-- Run once in Supabase > SQL Editor. Safe to run again: plots that already exist are left as they are.
insert into public.plot_fixes (key, n, size) values
  ('D-p13248_15212', 69, '1K'),
  ('D-p13568_14990', 84, '1K')
on conflict (key) do update set n = excluded.n, size = excluded.size, updated_at = now();

insert into public.plots (id, block, num, size, tags)
select v.id, v.block, v.num, v.size, v.tags::text[] from (values
  ('B-702', 'B', 702, '1K', '{}'),
  ('B-708', 'B', 708, '1K', '{}'),
  ('C-363', 'C', 363, '1K', '{}'),
  ('C-375', 'C', 375, '1K', '{}'),
  ('D-46', 'D', 46, '1K', '{}'),
  ('D-55', 'D', 55, '1K', '{}'),
  ('D-59', 'D', 59, '1K', '{}'),
  ('D-69', 'D', 69, '1K', '{}'),
  ('D-84', 'D', 84, '1K', '{}'),
  ('D-95', 'D', 95, '1K', '{}'),
  ('D-96', 'D', 96, '1K', '{}'),
  ('D-151', 'D', 151, '1K', '{}'),
  ('D-164', 'D', 164, '1K', '{}'),
  ('D-166', 'D', 166, '1K', '{}'),
  ('D-190', 'D', 190, '1K', '{}'),
  ('D-219', 'D', 219, '1K', '{}'),
  ('D-264', 'D', 264, '1K', '{}'),
  ('D-275', 'D', 275, '1K', '{}'),
  ('D-286', 'D', 286, '1K', '{}'),
  ('D-293', 'D', 293, '1K', '{}'),
  ('E-617', 'E', 617, '1K', '{Corner}'),
  ('E-618', 'E', 618, '1K', '{}'),
  ('E-620', 'E', 620, '1K', '{}'),
  ('E-621', 'E', 621, '1K', '{}'),
  ('E-635', 'E', 635, '1K', '{}'),
  ('E-636', 'E', 636, 'X', '{Corner}'),
  ('E-637', 'E', 637, 'X', '{}'),
  ('E-638', 'E', 638, 'X', '{Corner}'),
  ('E-830', 'E', 830, '1K', '{Corner}'),
  ('E-831', 'E', 831, '1K', '{}'),
  ('E-849', 'E', 849, '1K', '{Corner}'),
  ('E-850', 'E', 850, '1K', '{}'),
  ('E-851', 'E', 851, '1K', '{Corner}'),
  ('E-870', 'E', 870, 'X', '{Corner}')
) as v(id, block, num, size, tags)
on conflict (id) do nothing;

insert into public.activity (plot_id, kind, body)
select id, 'added', id || ' added to our plots (no price yet)' from public.plots
where id in ('B-702', 'B-708', 'C-363', 'C-375', 'D-46', 'D-55', 'D-59', 'D-69', 'D-84', 'D-95', 'D-96', 'D-151', 'D-164', 'D-166', 'D-190', 'D-219', 'D-264', 'D-275', 'D-286', 'D-293', 'E-617', 'E-618', 'E-620', 'E-621', 'E-635', 'E-636', 'E-637', 'E-638', 'E-830', 'E-831', 'E-849', 'E-850', 'E-851', 'E-870') and created_at > now() - interval '5 minutes';

select count(*) as our_new_plots from public.plots where price is null and kind = 'own';

-- One-time setup of a live Supabase project, AFTER running schema.sql in the SQL editor.
--
-- Before running this:
--   1. Authentication > Users > "Add user": create the owner and each employee with an email and a password
--      (tick "Auto confirm user"). These are the logins for the staff app.
--   2. Authentication > Sign In / Providers: turn OFF "Allow new users to sign up", so nobody else can make an account.
--      (An account that is not in the staff table sees nothing anyway, but there is no reason to allow it.)
--   3. Replace the gym name and the emails below, then run this whole file.

-- Private bucket for members' face photos (the door agent downloads them from here).
insert into storage.buckets (id, name, public) values ('faces', 'faces', false) on conflict (id) do nothing;

-- The gym. Price and rate can be changed later by the owner in Settings.
insert into gyms (name, price_usd, lbp_rate) values ('YOUR GYM NAME', 60, 90000);

-- Link the staff logins to the gym. Add one line per employee.
insert into staff (user_id, gym_id, role)
select u.id, g.id, v.role
  from (values ('owner@example.com', 'owner'),
               ('reception@example.com', 'employee')) as v(email, role)
  join auth.users u on lower(u.email) = lower(v.email)
  cross join (select id from gyms where name = 'YOUR GYM NAME') g;

-- Check: every login you created should be listed here with its role.
select u.email, s.role, g.name as gym, g.id as gym_id
  from staff s join auth.users u on u.id = s.user_id join gyms g on g.id = s.gym_id;

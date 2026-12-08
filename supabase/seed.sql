-- Family Doctor Alerts — seed data (SAMPLE clinics only)
-- Run after supabase/schema.sql. These are the 8 sample clinics from the
-- approved Jane-style prototype. They are NOT real listings.
-- Replace them with real clinic rows before launch (see README "Adding the
-- first real clinics"). To remove the samples:  delete from public.clinics
-- where is_sample = true;

insert into public.clinics
  (id, name, area, address_line, distance_km, status, tier, languages, note, is_sample)
values
  ('sample-lakeshore', 'Lakeshore Family Health', 'Etobicoke', 'Lakeshore Blvd W', 2.1, 'accepting', 'verified', array['English', 'Hindi', 'Punjabi'], 'Accepting families and individuals. Same-week meet-and-greets.', true),
  ('sample-queen-west', 'Queen West Medical', 'Toronto', 'Queen St W', 3.4, 'accepting', 'verified', array['English', 'Portuguese', 'Spanish'], 'Downtown clinic with evening hours twice a week.', true),
  ('sample-liberty-village', 'Liberty Village Health', 'Toronto', 'Liberty Village', 4.1, 'paused', 'verified', array['English', 'French'], 'Intake paused while two new physicians settle in. Alerts stay on.', true),
  ('sample-north-york', 'North York Family Practice', 'North York', 'Yonge & Sheppard', 5.8, 'accepting', 'verified', array['English', 'Mandarin'], 'Accepting new patients, with Mandarin-speaking staff on site.', true),
  ('sample-danforth', 'Danforth Village Clinic', 'East York', 'Danforth Ave', 6.2, 'waitlist', 'verified', array['English', 'Greek'], 'Waitlist open — average wait about 4–6 weeks.', true),
  ('sample-mississauga', 'Mississauga Central Family Doctors', 'Mississauga', 'Hurontario St', 9.5, 'unknown', 'free', array['English', 'Urdu', 'Arabic'], 'Listing not yet claimed by the clinic — status not confirmed.', true),
  ('sample-scarborough', 'Scarborough Family Care', 'Scarborough', 'Kennedy Rd', 11.0, 'waitlist', 'verified', array['English', 'Tamil', 'Urdu'], 'Waitlist open for families in Scarborough and East York.', true),
  ('sample-brampton', 'Brampton Family Health Team', 'Brampton', 'Queen St E', 14.2, 'accepting', 'verified', array['English', 'Punjabi', 'Hindi'], 'Team-based practice — nurse practitioners and dietitian on site.', true)
on conflict (id) do update set
  name = excluded.name,
  area = excluded.area,
  address_line = excluded.address_line,
  distance_km = excluded.distance_km,
  status = excluded.status,
  tier = excluded.tier,
  languages = excluded.languages,
  note = excluded.note,
  is_sample = excluded.is_sample,
  updated_at = now();

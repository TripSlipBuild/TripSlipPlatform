-- TripSlip seed data — Stock Market Challenge 2026 (JA of Michigan)
-- Populates current schema: venues, experiences, teachers, rosters,
-- students, parents, student_parents, trips, permission_slips

-- ── 1. Venue ──────────────────────────────────────────────────
-- Uses same ID as seed-ja-financial-district.mjs so data stays consistent
INSERT INTO venues (id, name, description, contact_email, contact_phone, address)
VALUES (
  'aa000000-0000-0000-0000-000000000001',
  'Junior Achievement of Michigan',
  'Junior Achievement inspires and prepares young people to succeed in a global economy through volunteer-delivered, K-12 programs.',
  'info@jami.org',
  '+13139623170',
  '{"street": "1 Kennedy Square", "city": "Detroit", "state": "MI", "zipCode": "48226"}'::jsonb
)
ON CONFLICT (id) DO NOTHING;

-- ── 2. Experience ─────────────────────────────────────────────
INSERT INTO experiences (id, venue_id, title, description, duration_minutes, capacity, min_students, max_students, published, grade_levels, subjects)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'aa000000-0000-0000-0000-000000000001',
  'Stock Market Challenge 2026',
  '6-week experiential program — student teams manage virtual portfolios competing across Detroit schools.',
  330,  -- 9:00 AM to 2:30 PM
  200,
  10,
  50,
  true,
  ARRAY['10', '11', '12'],
  ARRAY['Economics', 'Mathematics', 'Business']
);

-- ── 3. Teachers (independent — no school/district required) ───
INSERT INTO teachers (id, first_name, last_name, email, independent) VALUES
  ('t0000000-0000-0000-0000-000000000001', 'Maria', 'Rodriguez', 'rodriguez@cass.dpscd.org', true),
  ('t0000000-0000-0000-0000-000000000002', 'James', 'Thompson', 'thompson@virtual.dpscd.org', true),
  ('t0000000-0000-0000-0000-000000000003', 'Angela', 'Williams', 'williams@se.dpscd.org', true),
  ('t0000000-0000-0000-0000-000000000004', 'David', 'Davis', 'davis@ren.dpscd.org', true),
  ('t0000000-0000-0000-0000-000000000005', 'Li', 'Chen', 'chen@hfa.edu', true),
  ('t0000000-0000-0000-0000-000000000006', 'Karen', 'Johnson', 'johnson@marygrove.edu', true);

-- ── 4. Rosters ────────────────────────────────────────────────
INSERT INTO rosters (id, teacher_id, name, grade_level) VALUES
  ('r0000000-0000-0000-0000-000000000001', 't0000000-0000-0000-0000-000000000001', 'Cass Tech — 11th Grade Economics', '11'),
  ('r0000000-0000-0000-0000-000000000003', 't0000000-0000-0000-0000-000000000003', 'Southeastern — 10th Grade Business', '10');

-- ── 5. Students (Cass Tech — Ms. Rodriguez) ───────────────────
INSERT INTO students (id, roster_id, first_name, last_name, grade) VALUES
  ('00000000-0000-0000-0002-000000000000', 'r0000000-0000-0000-0000-000000000001', 'Jaylen', 'Carter', '11'),
  ('00000000-0000-0000-0002-000000000001', 'r0000000-0000-0000-0000-000000000001', 'Nia', 'Washington', '11'),
  ('00000000-0000-0000-0002-000000000002', 'r0000000-0000-0000-0000-000000000001', 'Marcus', 'Thompson', '11'),
  ('00000000-0000-0000-0002-000000000003', 'r0000000-0000-0000-0000-000000000001', 'Amara', 'Okafor', '11'),
  ('00000000-0000-0000-0002-000000000004', 'r0000000-0000-0000-0000-000000000001', 'DeShawn', 'Mitchell', '11'),
  ('00000000-0000-0000-0002-000000000005', 'r0000000-0000-0000-0000-000000000001', 'Zoe', 'Kim', '11'),
  ('00000000-0000-0000-0002-000000000006', 'r0000000-0000-0000-0000-000000000001', 'Isaiah', 'Brown', '11'),
  ('00000000-0000-0000-0002-000000000007', 'r0000000-0000-0000-0000-000000000001', 'Aaliyah', 'Jackson', '11'),
  ('00000000-0000-0000-0002-000000000008', 'r0000000-0000-0000-0000-000000000001', 'Tyler', 'Garcia', '11'),
  ('00000000-0000-0000-0002-000000000009', 'r0000000-0000-0000-0000-000000000001', 'Destiny', 'Williams', '11');

-- ── 6. Students (Southeastern — Mrs. Williams) ────────────────
INSERT INTO students (id, roster_id, first_name, last_name, grade) VALUES
  ('00000000-0000-0000-0002-000000000010', 'r0000000-0000-0000-0000-000000000003', 'Malik', 'Reed', '10'),
  ('00000000-0000-0000-0002-000000000011', 'r0000000-0000-0000-0000-000000000003', 'Jasmine', 'Cole', '10'),
  ('00000000-0000-0000-0002-000000000012', 'r0000000-0000-0000-0000-000000000003', 'Andre', 'Price', '10'),
  ('00000000-0000-0000-0002-000000000013', 'r0000000-0000-0000-0000-000000000003', 'Kayla', 'Foster', '10'),
  ('00000000-0000-0000-0002-000000000014', 'r0000000-0000-0000-0000-000000000003', 'Elijah', 'Grant', '10');

-- ── 7. Parents ────────────────────────────────────────────────
INSERT INTO parents (id, first_name, last_name, email, phone, language) VALUES
  ('p0000000-0000-0000-0000-000000000001', 'Michelle', 'Carter', 'm.carter@gmail.com', '+13135551001', 'en'),
  ('p0000000-0000-0000-0000-000000000002', 'Derek', 'Washington', 'd.wash@yahoo.com', '+13135551002', 'en'),
  ('p0000000-0000-0000-0000-000000000003', 'Lisa', 'Thompson', 'lisa.t@gmail.com', '+13135551003', 'en'),
  ('p0000000-0000-0000-0000-000000000004', 'Chidi', 'Okafor', 'c.okafor@outlook.com', '+13135551004', 'en'),
  ('p0000000-0000-0000-0000-000000000005', 'Tamika', 'Mitchell', 'tamika.m@gmail.com', '+13135551005', 'en'),
  ('p0000000-0000-0000-0000-000000000006', 'James', 'Kim', 'j.kim@gmail.com', '+13135551006', 'en'),
  ('p0000000-0000-0000-0000-000000000007', 'Angela', 'Brown', 'a.brown@aol.com', '+13135551007', 'en'),
  ('p0000000-0000-0000-0000-000000000008', 'Robert', 'Jackson', 'r.jackson@gmail.com', '+13135551008', 'en'),
  ('p0000000-0000-0000-0000-000000000009', 'Maria', 'Garcia', 'm.garcia@gmail.com', '+13135551009', 'es'),
  ('p0000000-0000-0000-0000-000000000010', 'Kevin', 'Williams', 'k.will@gmail.com', '+13135551010', 'en'),
  ('p0000000-0000-0000-0000-000000000011', 'Sandra', 'Reed', 'sandra@mail.com', '+13135552000', 'en'),
  ('p0000000-0000-0000-0000-000000000012', 'Tony', 'Cole', 'tony@mail.com', '+13135552001', 'en'),
  ('p0000000-0000-0000-0000-000000000013', 'Diana', 'Price', 'diana@mail.com', '+13135552002', 'en'),
  ('p0000000-0000-0000-0000-000000000014', 'Marcus', 'Foster', 'marcus@mail.com', '+13135552003', 'en'),
  ('p0000000-0000-0000-0000-000000000015', 'Tina', 'Grant', 'tina@mail.com', '+13135552004', 'en');

-- ── 8. Student–Parent Links ──────────────────────────────────
INSERT INTO student_parents (student_id, parent_id, relationship, primary_contact) VALUES
  ('00000000-0000-0000-0002-000000000000', 'p0000000-0000-0000-0000-000000000001', 'mother', true),
  ('00000000-0000-0000-0002-000000000001', 'p0000000-0000-0000-0000-000000000002', 'father', true),
  ('00000000-0000-0000-0002-000000000002', 'p0000000-0000-0000-0000-000000000003', 'mother', true),
  ('00000000-0000-0000-0002-000000000003', 'p0000000-0000-0000-0000-000000000004', 'father', true),
  ('00000000-0000-0000-0002-000000000004', 'p0000000-0000-0000-0000-000000000005', 'mother', true),
  ('00000000-0000-0000-0002-000000000005', 'p0000000-0000-0000-0000-000000000006', 'father', true),
  ('00000000-0000-0000-0002-000000000006', 'p0000000-0000-0000-0000-000000000007', 'mother', true),
  ('00000000-0000-0000-0002-000000000007', 'p0000000-0000-0000-0000-000000000008', 'father', true),
  ('00000000-0000-0000-0002-000000000008', 'p0000000-0000-0000-0000-000000000009', 'mother', true),
  ('00000000-0000-0000-0002-000000000009', 'p0000000-0000-0000-0000-000000000010', 'father', true),
  ('00000000-0000-0000-0002-000000000010', 'p0000000-0000-0000-0000-000000000011', 'mother', true),
  ('00000000-0000-0000-0002-000000000011', 'p0000000-0000-0000-0000-000000000012', 'father', true),
  ('00000000-0000-0000-0002-000000000012', 'p0000000-0000-0000-0000-000000000013', 'mother', true),
  ('00000000-0000-0000-0002-000000000013', 'p0000000-0000-0000-0000-000000000014', 'father', true),
  ('00000000-0000-0000-0002-000000000014', 'p0000000-0000-0000-0000-000000000015', 'mother', true);

-- ── 9. Trips (with direct_link_token — this is what makes links work) ──
-- Cass Tech trip — confirmed, school-funded
INSERT INTO trips (id, experience_id, teacher_id, trip_date, trip_time, student_count, status, direct_link_token, is_free, funding_model, transportation)
VALUES (
  'trip0000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000001',
  't0000000-0000-0000-0000-000000000001',
  '2026-03-15',
  '09:00:00',
  10,
  'confirmed',
  'smc-cass-2026-a1b2c3d4',
  false,
  'school_funded',
  '{"type": "school_bus", "departureTime": "08:00", "returnTime": "15:00", "pickupLocation": "Cass Tech main entrance"}'::jsonb
);
UPDATE trips SET special_requirements = '{"teacher_name": "Ms. Rodriguez", "teacher_school": "Cass Technical High School", "teacher_class": "11th Grade Economics"}'
WHERE id = 'trip0000-0000-0000-0000-000000000001';

-- Southeastern trip — pending, parents pay
INSERT INTO trips (id, experience_id, teacher_id, trip_date, trip_time, student_count, status, direct_link_token, is_free, funding_model, transportation)
VALUES (
  'trip0000-0000-0000-0000-000000000002',
  '00000000-0000-0000-0000-000000000001',
  't0000000-0000-0000-0000-000000000003',
  '2026-03-22',
  '09:00:00',
  5,
  'pending',
  'smc-se-2026-e5f6g7h8',
  false,
  'parent_pay',
  '{"type": "school_bus", "departureTime": "07:45", "returnTime": "15:15", "pickupLocation": "Southeastern bus loop"}'::jsonb
);
UPDATE trips SET special_requirements = '{"teacher_name": "Mrs. Williams", "teacher_school": "Southeastern High School", "teacher_class": "10th Grade Business"}'
WHERE id = 'trip0000-0000-0000-0000-000000000002';

-- ── 10. Permission Slips (Cass Tech students) ────────────────
INSERT INTO permission_slips (id, trip_id, student_id, status) VALUES
  ('slip0000-0000-0000-0000-000000000001', 'trip0000-0000-0000-0000-000000000001', '00000000-0000-0000-0002-000000000000', 'pending'),
  ('slip0000-0000-0000-0000-000000000002', 'trip0000-0000-0000-0000-000000000001', '00000000-0000-0000-0002-000000000001', 'pending'),
  ('slip0000-0000-0000-0000-000000000003', 'trip0000-0000-0000-0000-000000000001', '00000000-0000-0000-0002-000000000002', 'pending'),
  ('slip0000-0000-0000-0000-000000000004', 'trip0000-0000-0000-0000-000000000001', '00000000-0000-0000-0002-000000000003', 'pending'),
  ('slip0000-0000-0000-0000-000000000005', 'trip0000-0000-0000-0000-000000000001', '00000000-0000-0000-0002-000000000004', 'pending'),
  ('slip0000-0000-0000-0000-000000000006', 'trip0000-0000-0000-0000-000000000001', '00000000-0000-0000-0002-000000000005', 'pending'),
  ('slip0000-0000-0000-0000-000000000007', 'trip0000-0000-0000-0000-000000000001', '00000000-0000-0000-0002-000000000006', 'pending'),
  ('slip0000-0000-0000-0000-000000000008', 'trip0000-0000-0000-0000-000000000001', '00000000-0000-0000-0002-000000000007', 'pending'),
  ('slip0000-0000-0000-0000-000000000009', 'trip0000-0000-0000-0000-000000000001', '00000000-0000-0000-0002-000000000008', 'pending'),
  ('slip0000-0000-0000-0000-000000000010', 'trip0000-0000-0000-0000-000000000001', '00000000-0000-0000-0002-000000000009', 'pending');

-- ── 11. Permission Slips (Southeastern students) ─────────────
INSERT INTO permission_slips (id, trip_id, student_id, status) VALUES
  ('slip0000-0000-0000-0000-000000000011', 'trip0000-0000-0000-0000-000000000002', '00000000-0000-0000-0002-000000000010', 'pending'),
  ('slip0000-0000-0000-0000-000000000012', 'trip0000-0000-0000-0000-000000000002', '00000000-0000-0000-0002-000000000011', 'pending'),
  ('slip0000-0000-0000-0000-000000000013', 'trip0000-0000-0000-0000-000000000002', '00000000-0000-0000-0002-000000000012', 'pending'),
  ('slip0000-0000-0000-0000-000000000014', 'trip0000-0000-0000-0000-000000000002', '00000000-0000-0000-0002-000000000013', 'pending'),
  ('slip0000-0000-0000-0000-000000000015', 'trip0000-0000-0000-0000-000000000002', '00000000-0000-0000-0002-000000000014', 'pending');

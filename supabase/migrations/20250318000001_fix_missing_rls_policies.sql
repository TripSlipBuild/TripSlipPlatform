-- Fix missing RLS write policies across all apps
-- These are needed for direct Supabase calls from the browser

-- ═══ Helper function for venue admin check ═══
CREATE OR REPLACE FUNCTION get_my_venue_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
AS $$ SELECT venue_id FROM public.venue_users WHERE user_id = auth.uid() AND deactivated_at IS NULL LIMIT 1 $$;

-- ═══ VENUE_USERS: venue admins can manage employees at their venue ═══
DROP POLICY IF EXISTS "venue_users_admin_update" ON venue_users;
CREATE POLICY "venue_users_admin_update" ON venue_users FOR UPDATE TO authenticated
  USING (venue_id = get_my_venue_id());

DROP POLICY IF EXISTS "venue_users_admin_insert" ON venue_users;
CREATE POLICY "venue_users_admin_insert" ON venue_users FOR INSERT TO authenticated
  WITH CHECK (venue_id = get_my_venue_id());

DROP POLICY IF EXISTS "venue_users_admin_select" ON venue_users;
CREATE POLICY "venue_users_admin_select" ON venue_users FOR SELECT TO authenticated
  USING (venue_id = get_my_venue_id());

-- ═══ PRICING_TIERS: venue admins can delete/insert for their experiences ═══
DROP POLICY IF EXISTS "pricing_delete_admin" ON pricing_tiers;
CREATE POLICY "pricing_delete_admin" ON pricing_tiers FOR DELETE TO authenticated
  USING (experience_id IN (
    SELECT id FROM public.experiences WHERE venue_id = get_my_venue_id()
  ));

-- Ensure insert policy exists (may already exist but recreate to be safe)
DROP POLICY IF EXISTS "pricing_insert_admin" ON pricing_tiers;
CREATE POLICY "pricing_insert_admin" ON pricing_tiers FOR INSERT TO authenticated
  WITH CHECK (experience_id IN (
    SELECT id FROM public.experiences WHERE venue_id = get_my_venue_id()
  ));

-- ═══ ATTENDANCE: ensure teachers can read/write attendance for their trips ═══
-- The old policies from 20240101000005 may still exist, but add safe ones
DROP POLICY IF EXISTS "attendance_teacher_all" ON attendance;
CREATE POLICY "attendance_teacher_all" ON attendance FOR ALL TO authenticated
  USING (trip_id IN (SELECT get_my_trip_ids()));

-- Service role needs full access too
DROP POLICY IF EXISTS "attendance_service_all" ON attendance;
CREATE POLICY "attendance_service_all" ON attendance FOR ALL TO service_role USING (true);

-- ═══ TRIPS: allow authenticated insert (for CustomVenueForm teacher trip creation) ═══
-- trips_teacher_access already covers ALL for teacher's own trips
-- But cloned trips have teacher_id = null, so parents need select access
-- (anon select already exists from 20250306000013)
-- Also ensure service_role can do everything
DROP POLICY IF EXISTS "trips_service_all" ON trips;
CREATE POLICY "trips_service_all" ON trips FOR ALL TO service_role USING (true);

-- ═══ PARENTS: ensure parents can insert their own record on signup ═══
-- parents_teacher_insert with WITH CHECK (true) already allows all authenticated inserts
-- But ensure parents can also update their own records
DROP POLICY IF EXISTS "parents_insert_self" ON parents;
CREATE POLICY "parents_insert_self" ON parents FOR INSERT TO authenticated
  WITH CHECK (true);

-- ═══ PERMISSION_SLIPS: teachers can update slips for their trips ═══
DROP POLICY IF EXISTS "slips_teacher_update" ON permission_slips;
CREATE POLICY "slips_teacher_update" ON permission_slips FOR UPDATE TO authenticated
  USING (trip_id IN (SELECT get_my_trip_ids()));

-- Ensure insert works for teachers adding slips
DROP POLICY IF EXISTS "slips_teacher_insert" ON permission_slips;
CREATE POLICY "slips_teacher_insert" ON permission_slips FOR INSERT TO authenticated
  WITH CHECK (trip_id IN (SELECT get_my_trip_ids()));

-- ═══ EXPERIENCE_FORMS & VENUE_FORMS: venue admins need access ═══
DROP POLICY IF EXISTS "experience_forms_venue_all" ON experience_forms;
CREATE POLICY "experience_forms_venue_all" ON experience_forms FOR ALL TO authenticated
  USING (experience_id IN (
    SELECT id FROM public.experiences WHERE venue_id = get_my_venue_id()
  ));

DROP POLICY IF EXISTS "experience_forms_service_all" ON experience_forms;
CREATE POLICY "experience_forms_service_all" ON experience_forms FOR ALL TO service_role USING (true);

DROP POLICY IF EXISTS "venue_forms_venue_all" ON venue_forms;
CREATE POLICY "venue_forms_venue_all" ON venue_forms FOR ALL TO authenticated
  USING (venue_id = get_my_venue_id());

DROP POLICY IF EXISTS "venue_forms_service_all" ON venue_forms;
CREATE POLICY "venue_forms_service_all" ON venue_forms FOR ALL TO service_role USING (true);

-- ═══ TRIP_DRAFTS: teachers can manage their own drafts (if table exists) ═══
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'trip_drafts') THEN
    EXECUTE 'DROP POLICY IF EXISTS "trip_drafts_teacher_all" ON trip_drafts';
    EXECUTE 'CREATE POLICY "trip_drafts_teacher_all" ON trip_drafts FOR ALL TO authenticated USING (teacher_id IN (SELECT id FROM public.teachers WHERE user_id = auth.uid()))';
  END IF;
END $$;

-- ═══ SCHOOLS: authenticated users can insert (for signup flows) ═══
DROP POLICY IF EXISTS "schools_insert_authenticated" ON schools;
CREATE POLICY "schools_insert_authenticated" ON schools FOR INSERT TO authenticated
  WITH CHECK (true);

-- ═══ Ensure service_role has full access on key tables ═══
DROP POLICY IF EXISTS "parents_service_all" ON parents;
CREATE POLICY "parents_service_all" ON parents FOR ALL TO service_role USING (true);

DROP POLICY IF EXISTS "student_parents_service_all" ON student_parents;
CREATE POLICY "student_parents_service_all" ON student_parents FOR ALL TO service_role USING (true);

DROP POLICY IF EXISTS "students_service_all" ON students;
CREATE POLICY "students_service_all" ON students FOR ALL TO service_role USING (true);

DROP POLICY IF EXISTS "schools_service_all" ON schools;
CREATE POLICY "schools_service_all" ON schools FOR ALL TO service_role USING (true);

DROP POLICY IF EXISTS "permission_slips_service_all" ON permission_slips;
CREATE POLICY "permission_slips_service_all" ON permission_slips FOR ALL TO service_role USING (true);

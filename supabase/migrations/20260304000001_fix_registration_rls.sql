-- Fix RLS policies to allow user registration
-- This migration adds policies to allow users to register and create their initial role assignments

-- Allow users to create their own role assignment during registration
DROP POLICY IF EXISTS "Allow user registration role assignment" ON user_role_assignments;
CREATE POLICY "Allow user registration role assignment"
  ON user_role_assignments FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Allow users to read their own role assignments
DROP POLICY IF EXISTS "Allow user read own roles" ON user_role_assignments;
CREATE POLICY "Allow user read own roles"
  ON user_role_assignments FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Allow authenticated users to read roles table
DROP POLICY IF EXISTS "Allow authenticated read roles" ON user_roles;
CREATE POLICY "Allow authenticated read roles"
  ON user_roles FOR SELECT TO authenticated
  USING (true);

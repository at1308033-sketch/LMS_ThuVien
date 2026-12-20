-- =============================================================================
-- School Library Management System: Upgrade Live NeonDB to THPT (Khối 10-12)
-- Safe idempotent migration from PRIMARY/SECONDARY (1-9) -> THPT (10-12)
-- Run directly in Neon SQL Editor (Primary • Active, lms_library)
-- =============================================================================

BEGIN;

-- 1. Migrate PolicyTargetGroup enum -> ('STUDENT', 'TEACHER') preserving all transactions
DO $$
DECLARE
  v_has_old_enum BOOLEAN;
  v_student_policy_id UUID;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'PolicyTargetGroup'
      AND e.enumlabel IN ('PRIMARY_STUDENT', 'SECONDARY_STUDENT')
  ) INTO v_has_old_enum;

  IF v_has_old_enum THEN
    DROP INDEX IF EXISTS "library_policies_target_group_key";
    ALTER TABLE "library_policies"
      ALTER COLUMN "target_group" TYPE TEXT USING "target_group"::TEXT;

    -- Ensure unified STUDENT (THPT) policy exists
    SELECT "id" INTO v_student_policy_id
    FROM "library_policies"
    WHERE "target_group" = 'STUDENT'
    LIMIT 1;

    IF v_student_policy_id IS NULL THEN
      INSERT INTO "library_policies" (
        "id", "target_group", "max_concurrent_books", "default_loan_days",
        "max_renewals", "renewal_days", "reservation_hold_days",
        "allow_overdue_renewal", "damage_compensation_rate", "is_active"
      )
      VALUES (gen_random_uuid(), 'STUDENT', 4, 14, 2, 7, 3, false, 1.00, true)
      RETURNING "id" INTO v_student_policy_id;
    END IF;

    -- Repoint existing borrow_transactions cleanly before deleting old policies
    UPDATE "borrow_transactions"
    SET "policy_id" = v_student_policy_id
    WHERE "policy_id" IN (
      SELECT "id" FROM "library_policies"
      WHERE "target_group" IN ('PRIMARY_STUDENT', 'SECONDARY_STUDENT')
    );

    DELETE FROM "library_policies"
    WHERE "target_group" IN ('PRIMARY_STUDENT', 'SECONDARY_STUDENT');

    CREATE TYPE "PolicyTargetGroup_new" AS ENUM ('STUDENT', 'TEACHER');
    ALTER TABLE "library_policies"
      ALTER COLUMN "target_group" TYPE "PolicyTargetGroup_new" USING "target_group"::"PolicyTargetGroup_new";

    DROP TYPE "PolicyTargetGroup";
    ALTER TYPE "PolicyTargetGroup_new" RENAME TO "PolicyTargetGroup";
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "library_policies_target_group_key"
  ON "library_policies"("target_group");

-- 2. Simplify school_classes strictly to THPT Khối 10, 11, 12
ALTER TABLE "school_classes" DROP CONSTRAINT IF EXISTS "chk_school_classes_stage";
ALTER TABLE "school_classes" DROP CONSTRAINT IF EXISTS "chk_school_classes_grade_level";
DROP INDEX IF EXISTS "school_classes_education_level_grade_level_idx";

UPDATE "school_classes"
SET "name" = CASE "name"
  WHEN '3A' THEN '10A1'
  WHEN '5B' THEN '10A2'
  WHEN '6A' THEN '11A1'
  WHEN '8A' THEN '12A1'
  WHEN '9B' THEN '12A2'
  WHEN '6A-Chuyển đổi' THEN '10A-Chuyển đổi'
  ELSE "name"
END,
"grade_level" = CASE
  WHEN "grade_level" <= 5 THEN 10
  WHEN "grade_level" IN (6, 7) THEN 11
  WHEN "grade_level" IN (8, 9) THEN 12
  ELSE "grade_level"
END
WHERE "grade_level" < 10 OR "grade_level" > 12;

ALTER TABLE "school_classes" DROP COLUMN IF EXISTS "education_level";
DROP TYPE IF EXISTS "EducationLevel";

ALTER TABLE "school_classes"
  ADD CONSTRAINT "chk_school_classes_grade_level" CHECK ("grade_level" BETWEEN 10 AND 12);
CREATE INDEX IF NOT EXISTS "school_classes_grade_level_idx" ON "school_classes"("grade_level");

-- 3. Align book grade recommendations to THPT (10..12)
UPDATE "books"
SET "recommended_grade_min" = 10
WHERE "recommended_grade_min" IS NOT NULL AND "recommended_grade_min" < 10;

UPDATE "books"
SET "recommended_grade_max" = 12
WHERE "recommended_grade_max" IS NOT NULL AND "recommended_grade_max" < 10;

-- 4. Update demo emails cleanly to THPT student/teacher accounts (only if target doesn't collide)
UPDATE "users"
SET "username" = 'hs_10a1', "email" = 'student.10a1@schoollib.vn', "full_name" = 'Nguyễn Gia Huy'
WHERE "email" = 'student.primary@schoollib.vn'
  AND NOT EXISTS (SELECT 1 FROM "users" WHERE "email" = 'student.10a1@schoollib.vn');

UPDATE "users"
SET "username" = 'hs_12a1', "email" = 'student.12a1@schoollib.vn', "full_name" = 'Võ Minh Khôi'
WHERE "email" = 'student.secondary@schoollib.vn'
  AND NOT EXISTS (SELECT 1 FROM "users" WHERE "email" = 'student.12a1@schoollib.vn');

UPDATE "users"
SET "username" = 'gv_vanminh', "email" = 'teacher@schoollib.vn'
WHERE "email" = 'teacher.secondary@schoollib.vn'
  AND NOT EXISTS (SELECT 1 FROM "users" WHERE "email" = 'teacher@schoollib.vn');

UPDATE "students" SET "student_code" = 'HS-10-001' WHERE "student_code" = 'HS-TH-001' AND NOT EXISTS (SELECT 1 FROM "students" WHERE "student_code" = 'HS-10-001');
UPDATE "students" SET "student_code" = 'HS-12-001' WHERE "student_code" = 'HS-THCS-001' AND NOT EXISTS (SELECT 1 FROM "students" WHERE "student_code" = 'HS-12-001');

COMMIT;

SELECT
  (SELECT count(*) FROM "library_policies") AS policies_count,
  (SELECT string_agg("target_group"::text, ', ') FROM "library_policies") AS policy_groups,
  (SELECT count(*) FROM "school_classes" WHERE "grade_level" BETWEEN 10 AND 12) AS thpt_classes,
  (SELECT count(*) FROM "students") AS students_count,
  (SELECT count(*) FROM "teachers") AS teachers_count,
  (SELECT count(*) FROM "books") AS book_titles,
  (SELECT count(*) FROM "book_copies") AS book_copies;

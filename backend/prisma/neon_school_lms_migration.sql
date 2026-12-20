-- =============================================================================
-- School Library Management System (Tiểu học & THCS)
-- NeonDB PostgreSQL Migration & Constraint Script (22 Tables, 11 Enums)
-- Safe for both fresh installations and upgrading the legacy 10-table schema
-- =============================================================================

BEGIN;

-- 1. If legacy 10-table schema exists in public schema, preserve rows into _legacy_*
DO $$
DECLARE
  r RECORD;
  tbl TEXT;
  legacy_tables TEXT[] := ARRAY[
    'audit_logs',
    'notifications',
    'reservations',
    'fines',
    'loan_items',
    'loans',
    'readers',
    'books',
    'suppliers',
    'users'
  ];
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'books' AND column_name = 'code'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = '_legacy_books'
  ) THEN
    -- Drop foreign keys referencing legacy tables
    FOR r IN (
      SELECT conname, conrelid::regclass::text AS relname
      FROM pg_constraint
      WHERE contype = 'f'
        AND connamespace = 'public'::regnamespace
    ) LOOP
      EXECUTE format('ALTER TABLE %s DROP CONSTRAINT IF EXISTS %I', r.relname, r.conname);
    END LOOP;

    -- Drop non-primary indexes on legacy tables so target index names never collide
    FOR r IN (
      SELECT indexname
      FROM pg_indexes
      WHERE schemaname = 'public'
        AND tablename = ANY(legacy_tables)
        AND indexname NOT LIKE '%_pkey'
    ) LOOP
      EXECUTE format('DROP INDEX IF EXISTS public.%I', r.indexname);
    END LOOP;

    -- Rename legacy tables and primary key constraints cleanly
    FOREACH tbl IN ARRAY legacy_tables LOOP
      IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = tbl
      ) THEN
        EXECUTE format('ALTER TABLE public.%I RENAME TO %I', tbl, '_legacy_' || tbl);
        IF EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conname = tbl || '_pkey' AND connamespace = 'public'::regnamespace
        ) THEN
          EXECUTE format(
            'ALTER TABLE public.%I RENAME CONSTRAINT %I TO %I',
            '_legacy_' || tbl,
            tbl || '_pkey',
            '_legacy_' || tbl || '_pkey'
          );
        END IF;
      END IF;
    END LOOP;
  END IF;
END $$;

-- 2. Extensions (optional pg_trgm for fast Vietnamese title ILIKE search)
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_trgm;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- 3. Enums (idempotent creation)
DO $$ BEGIN CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'LOCKED', 'INACTIVE'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "EducationLevel" AS ENUM ('PRIMARY', 'SECONDARY'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ReaderCardStatus" AS ENUM ('ACTIVE', 'LOCKED', 'EXPIRED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "BookCopyCondition" AS ENUM ('GOOD', 'WORN', 'DAMAGED', 'LOST'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "BookCopyStatus" AS ENUM ('AVAILABLE', 'RESERVED', 'BORROWED', 'DAMAGED', 'LOST'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "BorrowRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "BorrowTransactionStatus" AS ENUM ('BORROWED', 'OVERDUE', 'RETURNED', 'LOST'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "RenewalRequestStatus" AS ENUM ('NONE', 'PENDING', 'APPROVED', 'REJECTED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "BorrowItemStatus" AS ENUM ('BORROWED', 'OVERDUE', 'RETURNED', 'DAMAGED', 'LOST'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "PolicyTargetGroup" AS ENUM ('PRIMARY_STUDENT', 'SECONDARY_STUDENT', 'TEACHER'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "NotificationType" AS ENUM ('INFO', 'SUCCESS', 'WARNING', 'ERROR'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 4. Tables
CREATE TABLE IF NOT EXISTS "users" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "username" VARCHAR(50) NOT NULL,
  "email" VARCHAR(150) NOT NULL,
  "password_hash" VARCHAR(255) NOT NULL,
  "full_name" VARCHAR(120) NOT NULL,
  "avatar_url" TEXT,
  "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
  "failed_login_attempts" SMALLINT NOT NULL DEFAULT 0,
  "locked_until" TIMESTAMP(3),
  "last_login_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMP(3),
  CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "roles" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code" VARCHAR(50) NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "description" TEXT,
  "is_system" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "permissions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code" VARCHAR(80) NOT NULL,
  "module" VARCHAR(50) NOT NULL,
  "description" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "user_roles" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "role_id" UUID NOT NULL,
  "assigned_by" UUID,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "user_roles_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "role_permissions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "role_id" UUID NOT NULL,
  "permission_id" UUID NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "academic_years" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code" VARCHAR(20) NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "start_date" DATE NOT NULL,
  "end_date" DATE NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "academic_years_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_academic_years_dates" CHECK ("end_date" > "start_date")
);

CREATE TABLE IF NOT EXISTS "teachers" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "teacher_code" VARCHAR(30) NOT NULL,
  "library_card_number" VARCHAR(30) NOT NULL,
  "department" VARCHAR(100),
  "phone" VARCHAR(20),
  "card_status" "ReaderCardStatus" NOT NULL DEFAULT 'ACTIVE',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMP(3),
  CONSTRAINT "teachers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "school_classes" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "academic_year_id" UUID NOT NULL,
  "homeroom_teacher_id" UUID,
  "name" VARCHAR(30) NOT NULL,
  "grade_level" SMALLINT NOT NULL,
  "education_level" "EducationLevel" NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMP(3),
  CONSTRAINT "school_classes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_school_classes_grade_level" CHECK ("grade_level" BETWEEN 1 AND 9),
  CONSTRAINT "chk_school_classes_stage" CHECK (
    ("grade_level" BETWEEN 1 AND 5 AND "education_level" = 'PRIMARY') OR
    ("grade_level" BETWEEN 6 AND 9 AND "education_level" = 'SECONDARY')
  )
);

CREATE TABLE IF NOT EXISTS "students" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "school_class_id" UUID NOT NULL,
  "student_code" VARCHAR(30) NOT NULL,
  "library_card_number" VARCHAR(30) NOT NULL,
  "card_status" "ReaderCardStatus" NOT NULL DEFAULT 'ACTIVE',
  "date_of_birth" DATE,
  "gender" VARCHAR(20),
  "guardian_name" VARCHAR(120),
  "guardian_phone" VARCHAR(20),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMP(3),
  CONSTRAINT "students_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "authors" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "name" VARCHAR(150) NOT NULL,
  "biography" TEXT,
  "nationality" VARCHAR(80),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "authors_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "publishers" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "name" VARCHAR(150) NOT NULL,
  "address" TEXT,
  "phone" VARCHAR(20),
  "email" VARCHAR(150),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "publishers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "categories" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code" VARCHAR(40) NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "parent_id" UUID,
  "description" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "books" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "isbn" VARCHAR(20),
  "title" VARCHAR(255) NOT NULL,
  "subtitle" VARCHAR(255),
  "category_id" UUID NOT NULL,
  "publisher_id" UUID,
  "publish_year" SMALLINT,
  "language" VARCHAR(40) NOT NULL DEFAULT 'Tiếng Việt',
  "page_count" INTEGER,
  "recommended_grade_min" SMALLINT,
  "recommended_grade_max" SMALLINT,
  "cover_url" TEXT,
  "description" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMP(3),
  CONSTRAINT "books_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "book_authors" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "book_id" UUID NOT NULL,
  "author_id" UUID NOT NULL,
  "author_order" SMALLINT NOT NULL DEFAULT 1,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "book_authors_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "book_copies" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "book_id" UUID NOT NULL,
  "copy_code" VARCHAR(40) NOT NULL,
  "shelf_location" VARCHAR(60),
  "condition" "BookCopyCondition" NOT NULL DEFAULT 'GOOD',
  "status" "BookCopyStatus" NOT NULL DEFAULT 'AVAILABLE',
  "acquired_at" DATE,
  "acquisition_source" VARCHAR(150),
  "unit_price" DECIMAL(12, 2),
  "notes" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMP(3),
  CONSTRAINT "book_copies_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "library_policies" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "target_group" "PolicyTargetGroup" NOT NULL,
  "max_concurrent_books" SMALLINT NOT NULL,
  "default_loan_days" SMALLINT NOT NULL,
  "max_renewals" SMALLINT NOT NULL,
  "renewal_days" SMALLINT NOT NULL,
  "reservation_hold_days" SMALLINT NOT NULL,
  "allow_overdue_renewal" BOOLEAN NOT NULL DEFAULT false,
  "damage_compensation_rate" DECIMAL(5, 2) NOT NULL DEFAULT 1.00,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "updated_by" UUID,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "library_policies_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "borrow_requests" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "request_code" VARCHAR(40) NOT NULL,
  "requester_user_id" UUID NOT NULL,
  "reviewed_by_user_id" UUID,
  "status" "BorrowRequestStatus" NOT NULL DEFAULT 'PENDING',
  "requested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewed_at" TIMESTAMP(3),
  "hold_expires_at" TIMESTAMP(3),
  "cancelled_at" TIMESTAMP(3),
  "rejection_reason" TEXT,
  "notes" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "borrow_requests_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "borrow_request_items" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "borrow_request_id" UUID NOT NULL,
  "book_id" UUID NOT NULL,
  "quantity" SMALLINT NOT NULL DEFAULT 1,
  "assigned_copy_id" UUID,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "borrow_request_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_borrow_request_items_qty" CHECK ("quantity" >= 1)
);

CREATE TABLE IF NOT EXISTS "borrow_transactions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "transaction_code" VARCHAR(40) NOT NULL,
  "borrower_user_id" UUID NOT NULL,
  "librarian_user_id" UUID NOT NULL,
  "borrow_request_id" UUID,
  "policy_id" UUID NOT NULL,
  "borrow_date" DATE NOT NULL,
  "due_date" DATE NOT NULL,
  "return_date" DATE,
  "renew_count" SMALLINT NOT NULL DEFAULT 0,
  "renewal_request_status" "RenewalRequestStatus" NOT NULL DEFAULT 'NONE',
  "renewal_requested_at" TIMESTAMP(3),
  "renewal_review_note" TEXT,
  "status" "BorrowTransactionStatus" NOT NULL DEFAULT 'BORROWED',
  "notes" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "borrow_transactions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "borrow_items" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "borrow_transaction_id" UUID NOT NULL,
  "book_copy_id" UUID NOT NULL,
  "status" "BorrowItemStatus" NOT NULL DEFAULT 'BORROWED',
  "returned_at" TIMESTAMP(3),
  "returned_to_user_id" UUID,
  "return_condition" "BookCopyCondition",
  "violation_note" TEXT,
  "compensation_amount" DECIMAL(12, 2),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "borrow_items_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "notifications" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "type" "NotificationType" NOT NULL DEFAULT 'INFO',
  "event_type" VARCHAR(50) NOT NULL DEFAULT 'SYSTEM',
  "title" VARCHAR(200) NOT NULL,
  "message" TEXT NOT NULL,
  "reference_type" VARCHAR(50),
  "reference_id" UUID,
  "is_read" BOOLEAN NOT NULL DEFAULT false,
  "read_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "audit_logs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "actor_user_id" UUID,
  "actor_email" VARCHAR(150),
  "action" VARCHAR(80) NOT NULL,
  "entity_type" VARCHAR(60) NOT NULL DEFAULT 'SYSTEM',
  "entity_id" UUID,
  "old_values" JSONB,
  "new_values" JSONB,
  "ip_address" VARCHAR(45),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- 5. Unique Constraints & Strategic Indexes
CREATE UNIQUE INDEX IF NOT EXISTS "users_username_key" ON "users"("username");
CREATE UNIQUE INDEX IF NOT EXISTS "users_email_key" ON "users"("email");
CREATE INDEX IF NOT EXISTS "users_status_idx" ON "users"("status");

CREATE UNIQUE INDEX IF NOT EXISTS "roles_code_key" ON "roles"("code");
CREATE UNIQUE INDEX IF NOT EXISTS "permissions_code_key" ON "permissions"("code");

CREATE UNIQUE INDEX IF NOT EXISTS "user_roles_user_id_role_id_key" ON "user_roles"("user_id", "role_id");
CREATE INDEX IF NOT EXISTS "user_roles_role_id_idx" ON "user_roles"("role_id");

CREATE UNIQUE INDEX IF NOT EXISTS "role_permissions_role_id_permission_id_key" ON "role_permissions"("role_id", "permission_id");

CREATE UNIQUE INDEX IF NOT EXISTS "academic_years_code_key" ON "academic_years"("code");
CREATE INDEX IF NOT EXISTS "academic_years_is_active_idx" ON "academic_years"("is_active");
CREATE UNIQUE INDEX IF NOT EXISTS "uq_academic_years_single_active" ON "academic_years"("is_active") WHERE "is_active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "school_classes_academic_year_id_name_key" ON "school_classes"("academic_year_id", "name");
CREATE INDEX IF NOT EXISTS "school_classes_education_level_grade_level_idx" ON "school_classes"("education_level", "grade_level");

CREATE UNIQUE INDEX IF NOT EXISTS "students_user_id_key" ON "students"("user_id");
CREATE UNIQUE INDEX IF NOT EXISTS "students_student_code_key" ON "students"("student_code");
CREATE UNIQUE INDEX IF NOT EXISTS "students_library_card_number_key" ON "students"("library_card_number");
CREATE INDEX IF NOT EXISTS "students_school_class_id_idx" ON "students"("school_class_id");
CREATE INDEX IF NOT EXISTS "students_card_status_idx" ON "students"("card_status");

CREATE UNIQUE INDEX IF NOT EXISTS "teachers_user_id_key" ON "teachers"("user_id");
CREATE UNIQUE INDEX IF NOT EXISTS "teachers_teacher_code_key" ON "teachers"("teacher_code");
CREATE UNIQUE INDEX IF NOT EXISTS "teachers_library_card_number_key" ON "teachers"("library_card_number");
CREATE INDEX IF NOT EXISTS "teachers_card_status_idx" ON "teachers"("card_status");

CREATE INDEX IF NOT EXISTS "authors_name_idx" ON "authors"("name");
CREATE UNIQUE INDEX IF NOT EXISTS "publishers_name_key" ON "publishers"("name");
CREATE UNIQUE INDEX IF NOT EXISTS "categories_code_key" ON "categories"("code");
CREATE UNIQUE INDEX IF NOT EXISTS "categories_name_key" ON "categories"("name");

CREATE UNIQUE INDEX IF NOT EXISTS "books_isbn_key" ON "books"("isbn");
CREATE INDEX IF NOT EXISTS "books_category_id_idx" ON "books"("category_id");
CREATE INDEX IF NOT EXISTS "books_recommended_grade_min_recommended_grade_max_idx" ON "books"("recommended_grade_min", "recommended_grade_max");

CREATE UNIQUE INDEX IF NOT EXISTS "book_authors_book_id_author_id_key" ON "book_authors"("book_id", "author_id");

CREATE UNIQUE INDEX IF NOT EXISTS "book_copies_copy_code_key" ON "book_copies"("copy_code");
CREATE INDEX IF NOT EXISTS "book_copies_book_id_status_idx" ON "book_copies"("book_id", "status");
CREATE INDEX IF NOT EXISTS "book_copies_status_idx" ON "book_copies"("status");

CREATE UNIQUE INDEX IF NOT EXISTS "library_policies_target_group_key" ON "library_policies"("target_group");

CREATE UNIQUE INDEX IF NOT EXISTS "borrow_requests_request_code_key" ON "borrow_requests"("request_code");
CREATE INDEX IF NOT EXISTS "borrow_requests_requester_user_id_status_idx" ON "borrow_requests"("requester_user_id", "status");
CREATE INDEX IF NOT EXISTS "borrow_requests_status_hold_expires_at_idx" ON "borrow_requests"("status", "hold_expires_at");

CREATE UNIQUE INDEX IF NOT EXISTS "borrow_request_items_borrow_request_id_book_id_key" ON "borrow_request_items"("borrow_request_id", "book_id");

CREATE UNIQUE INDEX IF NOT EXISTS "borrow_transactions_transaction_code_key" ON "borrow_transactions"("transaction_code");
CREATE UNIQUE INDEX IF NOT EXISTS "borrow_transactions_borrow_request_id_key" ON "borrow_transactions"("borrow_request_id");
CREATE INDEX IF NOT EXISTS "borrow_transactions_status_due_date_idx" ON "borrow_transactions"("status", "due_date");
CREATE INDEX IF NOT EXISTS "borrow_transactions_borrower_user_id_status_idx" ON "borrow_transactions"("borrower_user_id", "status");
CREATE INDEX IF NOT EXISTS "borrow_transactions_renewal_request_status_idx" ON "borrow_transactions"("renewal_request_status");

CREATE UNIQUE INDEX IF NOT EXISTS "borrow_items_borrow_transaction_id_book_copy_id_key" ON "borrow_items"("borrow_transaction_id", "book_copy_id");
CREATE INDEX IF NOT EXISTS "borrow_items_book_copy_id_status_idx" ON "borrow_items"("book_copy_id", "status");
-- Partial Unique Index enforcing BR-04 at DB engine level
CREATE UNIQUE INDEX IF NOT EXISTS "uq_borrow_items_active_copy" ON "borrow_items"("book_copy_id") WHERE "status" IN ('BORROWED', 'OVERDUE');

CREATE INDEX IF NOT EXISTS "notifications_user_id_is_read_created_at_idx" ON "notifications"("user_id", "is_read", "created_at");
CREATE INDEX IF NOT EXISTS "audit_logs_created_at_idx" ON "audit_logs"("created_at");
CREATE INDEX IF NOT EXISTS "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");
CREATE INDEX IF NOT EXISTS "audit_logs_action_created_at_idx" ON "audit_logs"("action", "created_at");

-- Optional GIN trigram index for book title search if pg_trgm is available
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
    EXECUTE 'CREATE INDEX IF NOT EXISTS "idx_books_title_trgm" ON "books" USING GIN ("title" gin_trgm_ops)';
  END IF;
END $$;

-- 6. Foreign Keys
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "teachers" ADD CONSTRAINT "teachers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "school_classes" ADD CONSTRAINT "school_classes_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "academic_years"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "school_classes" ADD CONSTRAINT "school_classes_homeroom_teacher_id_fkey" FOREIGN KEY ("homeroom_teacher_id") REFERENCES "teachers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "students" ADD CONSTRAINT "students_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "students" ADD CONSTRAINT "students_school_class_id_fkey" FOREIGN KEY ("school_class_id") REFERENCES "school_classes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "books" ADD CONSTRAINT "books_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "books" ADD CONSTRAINT "books_publisher_id_fkey" FOREIGN KEY ("publisher_id") REFERENCES "publishers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "book_authors" ADD CONSTRAINT "book_authors_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "book_authors" ADD CONSTRAINT "book_authors_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "authors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "book_copies" ADD CONSTRAINT "book_copies_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "library_policies" ADD CONSTRAINT "library_policies_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "borrow_requests" ADD CONSTRAINT "borrow_requests_requester_user_id_fkey" FOREIGN KEY ("requester_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "borrow_requests" ADD CONSTRAINT "borrow_requests_reviewed_by_user_id_fkey" FOREIGN KEY ("reviewed_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "borrow_request_items" ADD CONSTRAINT "borrow_request_items_borrow_request_id_fkey" FOREIGN KEY ("borrow_request_id") REFERENCES "borrow_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "borrow_request_items" ADD CONSTRAINT "borrow_request_items_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "borrow_request_items" ADD CONSTRAINT "borrow_request_items_assigned_copy_id_fkey" FOREIGN KEY ("assigned_copy_id") REFERENCES "book_copies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "borrow_transactions" ADD CONSTRAINT "borrow_transactions_borrower_user_id_fkey" FOREIGN KEY ("borrower_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "borrow_transactions" ADD CONSTRAINT "borrow_transactions_librarian_user_id_fkey" FOREIGN KEY ("librarian_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "borrow_transactions" ADD CONSTRAINT "borrow_transactions_borrow_request_id_fkey" FOREIGN KEY ("borrow_request_id") REFERENCES "borrow_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "borrow_transactions" ADD CONSTRAINT "borrow_transactions_policy_id_fkey" FOREIGN KEY ("policy_id") REFERENCES "library_policies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "borrow_items" ADD CONSTRAINT "borrow_items_borrow_transaction_id_fkey" FOREIGN KEY ("borrow_transaction_id") REFERENCES "borrow_transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "borrow_items" ADD CONSTRAINT "borrow_items_book_copy_id_fkey" FOREIGN KEY ("book_copy_id") REFERENCES "book_copies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "borrow_items" ADD CONSTRAINT "borrow_items_returned_to_user_id_fkey" FOREIGN KEY ("returned_to_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

COMMIT;

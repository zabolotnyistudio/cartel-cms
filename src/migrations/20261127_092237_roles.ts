import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Ролі з налаштовуваним доступом.
 * Було: users.role — одне з трьох фіксованих значень (admin / marketing / hr).
 * Стало: колекція roles (рівень доступу до кожного розділу) і users.role_id — посилання на роль.
 *
 * Міграція зберігає дані: створює три стандартні ролі з тими самими правами, що були раніше,
 * і переносить на них кожного наявного користувача. Лише після цього видаляє стару колонку.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_roles_permissions_pages" AS ENUM('none', 'read', 'edit');
  CREATE TYPE "public"."enum_roles_permissions_brands" AS ENUM('none', 'read', 'edit');
  CREATE TYPE "public"."enum_roles_permissions_investments" AS ENUM('none', 'read', 'edit');
  CREATE TYPE "public"."enum_roles_permissions_media" AS ENUM('none', 'read', 'edit');
  CREATE TYPE "public"."enum_roles_permissions_settings" AS ENUM('none', 'read', 'edit');
  CREATE TYPE "public"."enum_roles_permissions_inquiries" AS ENUM('none', 'read', 'edit');
  CREATE TYPE "public"."enum_roles_permissions_vacancies" AS ENUM('none', 'read', 'edit');
  CREATE TYPE "public"."enum_roles_permissions_applications" AS ENUM('none', 'read', 'edit');
  CREATE TYPE "public"."enum_roles_permissions_redirects" AS ENUM('none', 'read', 'edit');
  CREATE TABLE "roles" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"key" varchar,
  	"full_access" boolean DEFAULT false,
  	"permissions_pages" "enum_roles_permissions_pages" DEFAULT 'none',
  	"permissions_brands" "enum_roles_permissions_brands" DEFAULT 'none',
  	"permissions_investments" "enum_roles_permissions_investments" DEFAULT 'none',
  	"permissions_media" "enum_roles_permissions_media" DEFAULT 'none',
  	"permissions_settings" "enum_roles_permissions_settings" DEFAULT 'none',
  	"permissions_inquiries" "enum_roles_permissions_inquiries" DEFAULT 'none',
  	"permissions_vacancies" "enum_roles_permissions_vacancies" DEFAULT 'none',
  	"permissions_applications" "enum_roles_permissions_applications" DEFAULT 'none',
  	"permissions_redirects" "enum_roles_permissions_redirects" DEFAULT 'none',
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "roles_id" integer;
  CREATE UNIQUE INDEX "roles_name_idx" ON "roles" USING btree ("name");
  CREATE UNIQUE INDEX "roles_key_idx" ON "roles" USING btree ("key");
  CREATE INDEX "roles_updated_at_idx" ON "roles" USING btree ("updated_at");
  CREATE INDEX "roles_created_at_idx" ON "roles" USING btree ("created_at");

  -- Стандартні ролі: ті самі права, які раніше були «зашиті» в код
  INSERT INTO "roles" ("name", "key", "full_access",
    "permissions_pages", "permissions_brands", "permissions_investments", "permissions_media",
    "permissions_settings", "permissions_inquiries", "permissions_vacancies", "permissions_applications", "permissions_redirects")
  VALUES
    ('Адміністратор', 'admin', true, 'none', 'none', 'none', 'none', 'none', 'none', 'none', 'none', 'none'),
    ('Маркетинг', 'marketing', false, 'edit', 'edit', 'edit', 'edit', 'edit', 'edit', 'none', 'none', 'none'),
    ('HR', 'hr', false, 'none', 'none', 'none', 'none', 'none', 'none', 'edit', 'edit', 'none');

  -- Кожен наявний користувач отримує роль, що відповідає його старому значенню
  ALTER TABLE "users" ADD COLUMN "role_id" integer;
  UPDATE "users" SET "role_id" = (SELECT "id" FROM "roles" WHERE "roles"."key" = "users"."role"::text);
  ALTER TABLE "users" ALTER COLUMN "role_id" SET NOT NULL;
  ALTER TABLE "users" DROP COLUMN "role";
  DROP TYPE "public"."enum_users_role";

  ALTER TABLE "users" ADD CONSTRAINT "users_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_roles_fk" FOREIGN KEY ("roles_id") REFERENCES "public"."roles"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "users_role_idx" ON "users" USING btree ("role_id");
  CREATE INDEX "payload_locked_documents_rels_roles_id_idx" ON "payload_locked_documents_rels" USING btree ("roles_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  // Повернення до трьох фіксованих ролей. Користувачі з власними ролями отримують:
  // «Повний доступ» → admin, решта → marketing (права власних ролей при цьому втрачаються).
  await db.execute(sql`
   CREATE TYPE "public"."enum_users_role" AS ENUM('admin', 'marketing', 'hr');
  ALTER TABLE "users" ADD COLUMN "role" "enum_users_role" DEFAULT 'marketing' NOT NULL;
  UPDATE "users" SET "role" = (
    SELECT CASE
      WHEN r."key" IN ('admin', 'marketing', 'hr') THEN r."key"
      WHEN r."full_access" THEN 'admin'
      ELSE 'marketing'
    END::"enum_users_role"
    FROM "roles" r WHERE r."id" = "users"."role_id"
  ) WHERE "role_id" IS NOT NULL;

  ALTER TABLE "users" DROP CONSTRAINT "users_role_id_roles_id_fk";
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_roles_fk";
  DROP INDEX "users_role_idx";
  DROP INDEX "payload_locked_documents_rels_roles_id_idx";
  ALTER TABLE "users" DROP COLUMN "role_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "roles_id";
  DROP TABLE "roles" CASCADE;
  DROP TYPE "public"."enum_roles_permissions_pages";
  DROP TYPE "public"."enum_roles_permissions_brands";
  DROP TYPE "public"."enum_roles_permissions_investments";
  DROP TYPE "public"."enum_roles_permissions_media";
  DROP TYPE "public"."enum_roles_permissions_settings";
  DROP TYPE "public"."enum_roles_permissions_inquiries";
  DROP TYPE "public"."enum_roles_permissions_vacancies";
  DROP TYPE "public"."enum_roles_permissions_applications";
  DROP TYPE "public"."enum_roles_permissions_redirects";`)
}

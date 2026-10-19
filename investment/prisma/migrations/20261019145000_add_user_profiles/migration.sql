BEGIN;

CREATE TABLE public."User" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL,
    "image" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "User_email_key" ON public."User"("email");

CREATE FUNCTION public.sync_neon_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        DELETE FROM public."User" WHERE "id" = OLD."id";
        RETURN OLD;
    END IF;

    INSERT INTO public."User" (
        "id", "name", "email", "emailVerified", "image", "createdAt", "updatedAt"
    )
    VALUES (
        NEW."id", NEW."name", NEW."email", NEW."emailVerified",
        NEW."image", NEW."createdAt", NEW."updatedAt"
    )
    ON CONFLICT ("id") DO UPDATE SET
        "name" = EXCLUDED."name",
        "email" = EXCLUDED."email",
        "emailVerified" = EXCLUDED."emailVerified",
        "image" = EXCLUDED."image",
        "updatedAt" = EXCLUDED."updatedAt";

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_neon_auth_user() FROM PUBLIC;

CREATE TRIGGER sync_app_user
AFTER INSERT OR UPDATE OR DELETE ON neon_auth."user"
FOR EACH ROW EXECUTE FUNCTION public.sync_neon_auth_user();

INSERT INTO public."User" (
    "id", "name", "email", "emailVerified", "image", "createdAt", "updatedAt"
)
SELECT "id", "name", "email", "emailVerified", "image", "createdAt", "updatedAt"
FROM neon_auth."user";

COMMIT;

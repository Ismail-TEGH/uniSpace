-- UC-01 constraints that Prisma cannot express (docs/srs/04-data-model.md, Table 3.24).
-- The tables themselves are in the uc01_tables migration.

-- A university with students cannot be deleted. Prisma's default (SET NULL) would try to turn a
-- student into a student without a university, which chk_user_scope refuses anyway.
ALTER TABLE "user_account" DROP CONSTRAINT "user_account_university_id_fkey";
ALTER TABLE "user_account"
  ADD CONSTRAINT "user_account_university_id_fkey"
  FOREIGN KEY ("university_id") REFERENCES "university"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- uq_domain / uq_user_email: the values are stored normalized (Requirement 38).
ALTER TABLE "university_domain"
  ADD CONSTRAINT "chk_domain_normalized" CHECK ("domain" = lower(btrim("domain")));

ALTER TABLE "user_account"
  ADD CONSTRAINT "chk_email_normalized" CHECK ("email" = lower(btrim("email")));

-- chk_user_scope: students belong to one university; the admin is global.
ALTER TABLE "user_account"
  ADD CONSTRAINT "chk_user_scope" CHECK (
    ("role" = 'ADMIN' AND "university_id" IS NULL)
    OR ("role" = 'STUDENT' AND "university_id" IS NOT NULL)
  );

-- chk_otp_attempts: an OTP locks after 5 wrong attempts.
ALTER TABLE "otp_code"
  ADD CONSTRAINT "chk_otp_attempts" CHECK ("attempts" BETWEEN 0 AND 5);

-- chk_otp_purpose is already guaranteed by the OtpPurpose enum (a Postgres enum type refuses any
-- other value), so no extra CHECK is needed.

-- chk_balance: balances are never negative.
ALTER TABLE "wallet"
  ADD CONSTRAINT "chk_balance" CHECK ("campus_credits" >= 0 AND "real_coin" >= 0);

-- Ledger: amount > 0 (the direction column says whether it is added or taken).
ALTER TABLE "wallet_transaction"
  ADD CONSTRAINT "chk_ledger_amount" CHECK ("amount" > 0);

-- Ledger is append-only: UPDATE and DELETE are blocked by a trigger.
CREATE FUNCTION "block_ledger_change"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'wallet_transaction is append-only: % is not allowed', TG_OP
    USING ERRCODE = 'integrity_constraint_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_ledger_append_only"
  BEFORE UPDATE OR DELETE ON "wallet_transaction"
  FOR EACH ROW EXECUTE FUNCTION "block_ledger_change"();

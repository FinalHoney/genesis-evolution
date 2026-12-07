-- Experiments and generations are ledger rows: only their status columns may change, and rows
-- are never deleted. Every other column, including any added later, is immutable unless a
-- migration names it in the trigger's argument list.
CREATE FUNCTION "genesis_guard_immutable_columns"() RETURNS trigger
	LANGUAGE plpgsql
	SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
	IF (to_jsonb(NEW) - TG_ARGV) IS DISTINCT FROM (to_jsonb(OLD) - TG_ARGV) THEN
		RAISE EXCEPTION 'genesis_evolution: only % may change on %', array_to_string(TG_ARGV, ', '), TG_TABLE_NAME
			USING ERRCODE = 'restrict_violation';
	END IF;
	RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "experiments_immutable_history" BEFORE UPDATE ON "experiments"
	FOR EACH ROW EXECUTE FUNCTION "genesis_guard_immutable_columns"('status', 'pause_reason');
--> statement-breakpoint
CREATE TRIGGER "experiments_no_delete" BEFORE DELETE ON "experiments"
	FOR EACH ROW EXECUTE FUNCTION "genesis_reject_mutation"();
--> statement-breakpoint
CREATE TRIGGER "experiments_no_truncate" BEFORE TRUNCATE ON "experiments"
	FOR EACH STATEMENT EXECUTE FUNCTION "genesis_reject_mutation"();
--> statement-breakpoint
CREATE TRIGGER "generations_immutable_history" BEFORE UPDATE ON "generations"
	FOR EACH ROW EXECUTE FUNCTION "genesis_guard_immutable_columns"('state');
--> statement-breakpoint
CREATE TRIGGER "generations_no_delete" BEFORE DELETE ON "generations"
	FOR EACH ROW EXECUTE FUNCTION "genesis_reject_mutation"();
--> statement-breakpoint
CREATE TRIGGER "generations_no_truncate" BEFORE TRUNCATE ON "generations"
	FOR EACH STATEMENT EXECUTE FUNCTION "genesis_reject_mutation"();
--> statement-breakpoint
ALTER FUNCTION "genesis_reject_mutation"() SET search_path = pg_catalog, pg_temp;
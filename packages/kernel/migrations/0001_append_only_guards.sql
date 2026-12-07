-- The environment stamp is immutable, and state transitions are append-only.
-- These guards stop accidents; a superuser can still remove them deliberately.
CREATE FUNCTION "genesis_reject_mutation"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	RAISE EXCEPTION 'genesis_evolution: % on % is not allowed; this table is append-only', TG_OP, TG_TABLE_NAME
		USING ERRCODE = 'restrict_violation';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "genesis_instance_immutable" BEFORE UPDATE OR DELETE ON "genesis_instance"
	FOR EACH ROW EXECUTE FUNCTION "genesis_reject_mutation"();
--> statement-breakpoint
CREATE TRIGGER "genesis_instance_no_truncate" BEFORE TRUNCATE ON "genesis_instance"
	FOR EACH STATEMENT EXECUTE FUNCTION "genesis_reject_mutation"();
--> statement-breakpoint
CREATE TRIGGER "state_transitions_append_only" BEFORE UPDATE OR DELETE ON "state_transitions"
	FOR EACH ROW EXECUTE FUNCTION "genesis_reject_mutation"();
--> statement-breakpoint
CREATE TRIGGER "state_transitions_no_truncate" BEFORE TRUNCATE ON "state_transitions"
	FOR EACH STATEMENT EXECUTE FUNCTION "genesis_reject_mutation"();
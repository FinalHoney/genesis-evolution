CREATE TABLE "experiments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"domain" text NOT NULL,
	"config" jsonb NOT NULL,
	"policy_hash" text NOT NULL,
	"status" text DEFAULT 'ACTIVE' NOT NULL,
	"pause_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "experiments_status" CHECK ("experiments"."status" in ('ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED', 'FAILED')),
	CONSTRAINT "experiments_policy_hash" CHECK ("experiments"."policy_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "experiments_domain_not_empty" CHECK (length("experiments"."domain") > 0)
);
--> statement-breakpoint
CREATE TABLE "generations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"experiment_id" uuid NOT NULL,
	"index" integer NOT NULL,
	"state" text DEFAULT 'QUEUED' NOT NULL,
	"inputs" jsonb NOT NULL,
	"inputs_hash" text NOT NULL,
	"input_source_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "generations_experiment_index" UNIQUE("experiment_id","index"),
	CONSTRAINT "generations_index_non_negative" CHECK ("generations"."index" >= 0),
	CONSTRAINT "generations_state" CHECK ("generations"."state" in ('QUEUED', 'PLANNING', 'GENERATING', 'EVALUATING', 'AWAITING_FEEDBACK', 'LEARNING', 'COMPLETED', 'PAUSED', 'FAILED', 'CANCELLED')),
	CONSTRAINT "generations_inputs_hash" CHECK ("generations"."inputs_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "generations_input_source_ids_array" CHECK (jsonb_typeof("generations"."input_source_ids") = 'array')
);
--> statement-breakpoint
CREATE TABLE "genesis_instance" (
	"singleton" boolean PRIMARY KEY DEFAULT true NOT NULL,
	"instance_id" uuid NOT NULL,
	"role" text NOT NULL,
	"stamped_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "genesis_instance_instance_id_unique" UNIQUE("instance_id"),
	CONSTRAINT "genesis_instance_singleton" CHECK ("genesis_instance"."singleton"),
	CONSTRAINT "genesis_instance_role" CHECK ("genesis_instance"."role" in ('development', 'test', 'authoritative'))
);
--> statement-breakpoint
CREATE TABLE "state_transitions" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "state_transitions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"generation_id" uuid NOT NULL,
	"from_state" text,
	"to_state" text NOT NULL,
	"reason" text NOT NULL,
	"actor" text NOT NULL,
	"job_id" uuid,
	"fencing_token" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "state_transitions_from_state" CHECK ("state_transitions"."from_state" is null or "state_transitions"."from_state" in ('QUEUED', 'PLANNING', 'GENERATING', 'EVALUATING', 'AWAITING_FEEDBACK', 'LEARNING', 'COMPLETED', 'PAUSED', 'FAILED', 'CANCELLED')),
	CONSTRAINT "state_transitions_to_state" CHECK ("state_transitions"."to_state" in ('QUEUED', 'PLANNING', 'GENERATING', 'EVALUATING', 'AWAITING_FEEDBACK', 'LEARNING', 'COMPLETED', 'PAUSED', 'FAILED', 'CANCELLED')),
	CONSTRAINT "state_transitions_actor_not_empty" CHECK (length("state_transitions"."actor") > 0)
);
--> statement-breakpoint
ALTER TABLE "generations" ADD CONSTRAINT "generations_experiment_id_experiments_id_fk" FOREIGN KEY ("experiment_id") REFERENCES "public"."experiments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "state_transitions" ADD CONSTRAINT "state_transitions_generation_id_generations_id_fk" FOREIGN KEY ("generation_id") REFERENCES "public"."generations"("id") ON DELETE no action ON UPDATE no action;
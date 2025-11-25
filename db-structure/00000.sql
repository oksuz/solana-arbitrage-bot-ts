create database arb;

CREATE TABLE public.key_pairs (
	id serial4 NOT NULL,
	"label" varchar NOT NULL,
	public_key varchar NOT NULL,
	private_key jsonb NOT NULL,
	updated_at timestamptz DEFAULT CURRENT_TIMESTAMP NULL,
	created_at timestamptz DEFAULT CURRENT_TIMESTAMP NULL,
	CONSTRAINT key_pairs_pkey PRIMARY KEY (id)
);
CREATE INDEX idx_key_pairs_label ON public.key_pairs USING btree (label);
CREATE INDEX idx_key_pairs_public_key ON public.key_pairs USING btree (public_key);
CREATE UNIQUE INDEX idx_key_pairs_uniq ON public.key_pairs USING btree (public_key);


CREATE TABLE public.arb_tokens (
	id serial4 NOT NULL,
	symbol varchar NOT NULL,
	public_key varchar NOT NULL,
	is_active bool DEFAULT true NOT NULL,
	updated_at timestamptz DEFAULT CURRENT_TIMESTAMP NULL,
	created_at timestamptz DEFAULT CURRENT_TIMESTAMP NULL,
	CONSTRAINT arb_tokens_pkey PRIMARY KEY (id)
);
CREATE UNIQUE INDEX idx_arb_tokens_public_key ON public.arb_tokens USING btree (public_key);


CREATE TABLE public.transaction_history (
	id serial4 NOT NULL,
	"token" varchar NOT NULL,
	signature varchar NOT NULL,
	langind_service_id varchar NULL,
	elapsed_time int4 NULL,
	lamport_diff int4 NULL,
	swap_instructions jsonb NULL,
	error varchar NULL,
	is_executed bool DEFAULT false NULL,
	updated_at timestamptz DEFAULT CURRENT_TIMESTAMP NULL,
	created_at timestamptz DEFAULT CURRENT_TIMESTAMP NULL,
	CONSTRAINT transaction_history_pkey_id PRIMARY KEY (id)
);
CREATE INDEX idx_tx_history_sig ON public.transaction_history USING btree (signature);
CREATE INDEX idx_tx_history_token ON public.transaction_history USING btree (token);
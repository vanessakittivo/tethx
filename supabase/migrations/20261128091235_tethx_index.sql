-- Public rows are an index of devnet evidence. Solana receipt accounts remain authoritative.
create table public.registered_receipts (
  receipt_pda text primary key check (receipt_pda ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  issuer text not null check (issuer ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  owner_address text not null check (owner_address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  receipt_hash text not null check (receipt_hash ~ '^[0-9a-f]{64}$'),
  metadata_hash text not null check (metadata_hash ~ '^[0-9a-f]{64}$'),
  category integer not null check (category between 0 and 65535),
  cached_status text not null check (cached_status in ('Available', 'Pledged', 'Redeemed')),
  active_lender text check (active_lender is null or active_lender ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  commitment_sequence bigint not null check (commitment_sequence >= 0),
  chain_updated_at timestamptz not null,
  last_synced_at timestamptz not null default now(),
  observed_slot bigint check (observed_slot >= 0),
  constraint pledged_lender_consistency check ((cached_status = 'Pledged') = (active_lender is not null))
);

-- Keep the exact UTF-8 JSON string: jsonb would reorder keys and change the existing hash.
create table public.asset_metadata (
  receipt_pda text primary key check (receipt_pda ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  issuer text not null check (issuer ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  canonical_json text not null check (octet_length(canonical_json) between 2 and 8192),
  metadata_hash text not null check (metadata_hash ~ '^[0-9a-f]{64}$'),
  registration_signature text not null check (registration_signature ~ '^[1-9A-HJ-NP-Za-km-z]{64,88}$'),
  created_at timestamptz not null default now(),
  last_synced_at timestamptz not null default now(),
  constraint metadata_is_object check (jsonb_typeof(canonical_json::jsonb) = 'object')
);

create table public.indexed_transactions (
  signature text primary key check (signature ~ '^[1-9A-HJ-NP-Za-km-z]{64,88}$'),
  receipt_pda text references public.registered_receipts(receipt_pda),
  slot bigint not null check (slot >= 0),
  block_time timestamptz,
  succeeded boolean not null,
  instruction_name text check (instruction_name in ('RegisterAsset', 'PledgeAsset', 'ReleasePledge', 'RedeemAsset', 'AuthorizeIssuer', 'AuthorizeLender', 'InitializeProtocol')),
  error_json jsonb,
  last_synced_at timestamptz not null default now()
);

create table public.commitment_history (
  signature text primary key references public.indexed_transactions(signature),
  receipt_pda text not null references public.registered_receipts(receipt_pda),
  event_type text not null check (event_type in ('registered', 'pledged', 'released', 'redeemed')),
  sequence bigint not null check (sequence >= 0),
  lender text check (lender is null or lender ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  occurred_at timestamptz,
  observed_slot bigint not null check (observed_slot >= 0)
);

create table public.sync_checkpoints (
  stream text primary key check (stream in ('receipts', 'transactions')),
  cursor_signature text,
  observed_slot bigint check (observed_slot >= 0),
  last_synced_at timestamptz not null default now(),
  last_error text
);

create index registered_receipts_issuer_idx on public.registered_receipts (issuer);
create index registered_receipts_status_idx on public.registered_receipts (cached_status, last_synced_at desc);
create index indexed_transactions_receipt_idx on public.indexed_transactions (receipt_pda, slot desc);
create index commitment_history_receipt_idx on public.commitment_history (receipt_pda, observed_slot desc);
create index asset_metadata_commodity_idx on public.asset_metadata ((lower(canonical_json::jsonb ->> 'commodity')));

alter table public.registered_receipts enable row level security;
alter table public.asset_metadata enable row level security;
alter table public.indexed_transactions enable row level security;
alter table public.commitment_history enable row level security;
alter table public.sync_checkpoints enable row level security;

revoke all on public.registered_receipts, public.asset_metadata, public.indexed_transactions, public.commitment_history, public.sync_checkpoints from anon, authenticated;
grant select on public.registered_receipts, public.asset_metadata, public.indexed_transactions, public.commitment_history to anon, authenticated;
grant all on public.registered_receipts, public.asset_metadata, public.indexed_transactions, public.commitment_history, public.sync_checkpoints to service_role;

create policy public_read_receipts on public.registered_receipts for select to anon, authenticated using (true);
create policy public_read_metadata on public.asset_metadata for select to anon, authenticated using (true);
create policy public_read_transactions on public.indexed_transactions for select to anon, authenticated using (true);
create policy public_read_history on public.commitment_history for select to anon, authenticated using (true);

comment on table public.registered_receipts is 'Cached devnet index only. Verify current state against Solana before decisions.';
comment on table public.asset_metadata is 'Exact JSON preimage for an issuer committed on-chain metadata hash; does not prove physical inventory.';

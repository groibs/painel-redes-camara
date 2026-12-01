-- Esboço de banco de dados, não implantado. PostgreSQL 14+
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  network text NOT NULL CHECK(network IN ('instagram','tiktok','kwai','linkedin','facebook','x','other')),
  handle text NOT NULL, display_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(network,handle)
);
CREATE TABLE contents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), slug text NOT NULL UNIQUE,
  title text NOT NULL, description text, body_text text NOT NULL DEFAULT '',
  format text NOT NULL CHECK(format IN ('video','carousel','image','text','mixed')),
  status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','review','approved','published','archived')),
  published_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(), transcript text,
  CONSTRAINT published_date CHECK(status <> 'published' OR published_at IS NOT NULL)
);
CREATE TABLE media_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_id uuid NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
  position integer NOT NULL CHECK(position >= 0),
  storage_key text NOT NULL, mime_type text NOT NULL,
  alt_text text, captions_key text, duration_seconds numeric,
  rights text, checksum_sha256 text,
  UNIQUE(content_id,position)
);
CREATE TABLE external_publications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_id uuid NOT NULL REFERENCES contents(id),
  channel_id uuid NOT NULL REFERENCES channels(id),
  external_post_id text, external_url text,
  original_caption text, posted_at timestamptz,
  raw_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  imported_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(channel_id,external_post_id)
);
CREATE TABLE topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), slug text NOT NULL UNIQUE, name text NOT NULL
);
CREATE TABLE content_topics (
  content_id uuid NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
  topic_id uuid NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  PRIMARY KEY(content_id,topic_id)
);
CREATE TABLE featured_slots (
  slot smallint PRIMARY KEY CHECK(slot BETWEEN 1 AND 3),
  content_id uuid REFERENCES contents(id) ON DELETE SET NULL,
  starts_at timestamptz, ends_at timestamptz, note text
);
CREATE TABLE import_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id uuid REFERENCES channels(id),
  started_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL CHECK(status IN ('running','completed','partial','failed')),
  received integer NOT NULL DEFAULT 0, failed integer NOT NULL DEFAULT 0,
  details jsonb
);
CREATE TABLE audit_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  content_id uuid REFERENCES contents(id) ON DELETE SET NULL,
  actor_id uuid, event_name text NOT NULL, changes jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX published_contents_idx ON contents(published_at DESC,id) WHERE status='published';
CREATE INDEX content_search_idx ON contents USING gin(to_tsvector('portuguese',coalesce(title,'')||' '||coalesce(body_text,'')));
CREATE INDEX external_publications_content_idx ON external_publications(content_id);
CREATE INDEX media_by_content_idx ON media_assets(content_id,position);

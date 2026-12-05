-- Siel IA: tabelas isoladas. Não altera tabelas existentes da Omega.
CREATE TABLE IF NOT EXISTS siel_conversations (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_siel_conversations_updated ON siel_conversations(updated_at);
CREATE TABLE IF NOT EXISTS siel_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('user','assistant')),
  content TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'Cloudflare Workers AI',
  created_at TEXT NOT NULL,
  FOREIGN KEY(conversation_id) REFERENCES siel_conversations(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_siel_messages_conversation ON siel_messages(conversation_id, created_at);
CREATE TABLE IF NOT EXISTS siel_memories (
  id TEXT PRIMARY KEY,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS siel_auth_attempts (
  ip_hash TEXT PRIMARY KEY,
  window_start TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0
);

-- Estado dos plugins locais da SIEL.
CREATE TABLE IF NOT EXISTS siel_plugins (
  id TEXT PRIMARY KEY,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  updated_at TEXT NOT NULL
);

-- Especificações propostas pela SIEL; nunca são executadas automaticamente.
CREATE TABLE IF NOT EXISTS siel_plugin_proposals (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  capability TEXT NOT NULL,
  input_schema TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','reviewed','rejected')),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_siel_plugin_proposals_created ON siel_plugin_proposals(created_at);

#!/bin/bash
# Database initialization script
set -e

echo "Initializing database..."

psql -U user -d web_finance <<EOF
-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions(user_id, transaction_date);
CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(type);
CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(category_id);
CREATE INDEX IF NOT EXISTS idx_budgets_user ON budgets(user_id);
CREATE INDEX IF NOT EXISTS idx_telegram_bots_user ON telegram_bots(user_id);
CREATE INDEX IF NOT EXISTS idx_saving_goals_user ON saving_goals(user_id);
CREATE INDEX IF NOT EXISTS idx_investments_user ON investments(user_id);
CREATE INDEX IF NOT EXISTS idx_bills_user ON bills(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON subscriptions(user_id);

-- Full text search index
CREATE INDEX IF NOT EXISTS idx_transactions_search ON transactions USING GIN(to_tsvector('indonesian', description));

-- Row Level Security
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE telegram_bots ENABLE ROW LEVEL SECURITY;
ALTER TABLE saving_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE investments ENABLE ROW LEVEL SECURITY;
ALTER TABLE bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY user_isolation ON transactions USING (user_id = current_setting('app.current_user')::uuid);
CREATE POLICY user_isolation ON budgets USING (user_id = current_setting('app.current_user')::uuid);
CREATE POLICY user_isolation ON telegram_bots USING (user_id = current_setting('app.current_user')::uuid);

-- Seed default categories
INSERT INTO categories (name, type, icon, color, is_default) VALUES
  ('Gaji', 'income', 'briefcase', '#3b82f6', true),
  ('Freelance', 'income', 'code', '#8b5cf6', true),
  ('Investasi', 'income', 'trending-up', '#10b981', true),
  ('Makanan', 'expense', 'utensils-crossed', '#ef4444', true),
  ('Transportasi', 'expense', 'car', '#f59e0b', true),
  ('Belanja', 'expense', 'shopping-bag', '#ec4899', true),
  ('Tagihan', 'expense', 'file-text', '#6366f1', true),
  ('Hiburan', 'expense', 'gamepad-2', '#8b5cf6', true),
  ('Kesehatan', 'expense', 'heart-pulse', '#10b981', true),
  ('Pendidikan', 'expense', 'graduation-cap', '#14b8a6', true)
ON CONFLICT DO NOTHING;

EOF

echo "Database initialized successfully!"

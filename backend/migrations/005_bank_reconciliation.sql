-- Migration 005: Bank Reconciliation
-- Treasury Holding System
-- Created: 2024-12-04

-- Bank statements
CREATE TABLE bank_statements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
    file_path TEXT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    bank_name VARCHAR(100) NOT NULL,
    account_number VARCHAR(50) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    processed BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT check_date_range CHECK (end_date >= start_date)
);

-- Bank deposits extracted from statements
CREATE TABLE bank_deposits (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    statement_id UUID NOT NULL REFERENCES bank_statements(id) ON DELETE CASCADE,
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
    deposit_date DATE NOT NULL,
    amount DECIMAL(15, 2) NOT NULL CHECK (amount > 0),
    description TEXT,
    counterparty_name VARCHAR(255),
    is_intercompany BOOLEAN DEFAULT false,
    matched BOOLEAN DEFAULT false,
    matched_voucher_id UUID, -- Can link to invoice or transfer
    matched_voucher_type VARCHAR(20), -- 'invoice' or 'transfer'
    confidence DECIMAL(3, 2), -- Matching confidence 0.00 to 1.00
    matched_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT check_confidence CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
    CONSTRAINT check_matched CHECK (
        (matched = false AND matched_voucher_id IS NULL) OR
        (matched = true AND matched_voucher_id IS NOT NULL)
    )
);

-- AI training data for future ML agents
CREATE TABLE ai_training_data (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    agent_type VARCHAR(50) NOT NULL, -- 'matching', 'anomaly', 'prediction', etc.
    input_features JSONB NOT NULL,
    model_prediction JSONB,
    human_feedback JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes
CREATE INDEX idx_statements_company ON bank_statements(company_id);
CREATE INDEX idx_statements_dates ON bank_statements(start_date, end_date);
CREATE INDEX idx_statements_processed ON bank_statements(processed);

CREATE INDEX idx_deposits_statement ON bank_deposits(statement_id);
CREATE INDEX idx_deposits_company ON bank_deposits(company_id);
CREATE INDEX idx_deposits_date ON bank_deposits(deposit_date);
CREATE INDEX idx_deposits_matched ON bank_deposits(matched);
CREATE INDEX idx_deposits_voucher ON bank_deposits(matched_voucher_id);

CREATE INDEX idx_training_agent ON ai_training_data(agent_type);
CREATE INDEX idx_training_date ON ai_training_data(created_at);

COMMENT ON TABLE bank_statements IS 'Uploaded bank statements for reconciliation';
COMMENT ON TABLE bank_deposits IS 'Deposits extracted from bank statements';
COMMENT ON COLUMN bank_deposits.confidence IS 'Auto-matching confidence score (0-1)';
COMMENT ON TABLE ai_training_data IS 'Training data for future AI agents (Phase 2)';

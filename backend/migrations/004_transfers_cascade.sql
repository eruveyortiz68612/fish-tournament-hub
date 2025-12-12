-- Migration 004: Transfers and Cascade
-- Treasury Holding System
-- Created: 2024-12-04

-- Inter-company transfers
CREATE TABLE intercompany_transfers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    transaction_number VARCHAR(50) UNIQUE NOT NULL,
    source_company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
    target_company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
    source_level INTEGER NOT NULL,
    target_level INTEGER NOT NULL,
    transfer_direction VARCHAR(10) NOT NULL CHECK (transfer_direction IN ('up', 'down')),
    amount DECIMAL(15, 2) NOT NULL CHECK (amount > 0),
    commission DECIMAL(15, 2) DEFAULT 0 CHECK (commission >= 0),
    transfer_date DATE NOT NULL,
    description TEXT,
    chain_id UUID, -- Links transfers in a cascade
    hop_number INTEGER, -- Position in cascade chain (1, 2, 3...)
    reconciled BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT check_different_companies CHECK (source_company_id != target_company_id),
    CONSTRAINT check_chain_hop CHECK (
        (chain_id IS NULL AND hop_number IS NULL) OR
        (chain_id IS NOT NULL AND hop_number IS NOT NULL AND hop_number > 0)
    )
);

-- Indexes
CREATE INDEX idx_transfers_source ON intercompany_transfers(source_company_id);
CREATE INDEX idx_transfers_target ON intercompany_transfers(target_company_id);
CREATE INDEX idx_transfers_chain ON intercompany_transfers(chain_id);
CREATE INDEX idx_transfers_date ON intercompany_transfers(transfer_date);
CREATE INDEX idx_transfers_reconciled ON intercompany_transfers(reconciled);

-- Function to auto-generate transaction number
CREATE OR REPLACE FUNCTION generate_transaction_number()
RETURNS TRIGGER AS $$
DECLARE
    year_part VARCHAR(4);
    sequence_num INTEGER;
    new_number VARCHAR(50);
BEGIN
    year_part := TO_CHAR(NEW.transfer_date, 'YYYY');

    SELECT COALESCE(MAX(CAST(SUBSTRING(transaction_number FROM 10) AS INTEGER)), 0) + 1
    INTO sequence_num
    FROM intercompany_transfers
    WHERE transaction_number LIKE 'TRF-' || year_part || '-%';

    new_number := 'TRF-' || year_part || '-' || LPAD(sequence_num::TEXT, 4, '0');
    NEW.transaction_number := new_number;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for auto-generating transaction numbers
CREATE TRIGGER trigger_generate_transaction_number
    BEFORE INSERT ON intercompany_transfers
    FOR EACH ROW
    WHEN (NEW.transaction_number IS NULL OR NEW.transaction_number = '')
    EXECUTE FUNCTION generate_transaction_number();

-- Now add FK from invoices to transfers
ALTER TABLE intercompany_invoices
ADD CONSTRAINT fk_invoice_transfer
FOREIGN KEY (related_transfer_id) REFERENCES intercompany_transfers(id) ON DELETE SET NULL;

COMMENT ON TABLE intercompany_transfers IS 'Money transfers between companies';
COMMENT ON COLUMN intercompany_transfers.chain_id IS 'Groups transfers that are part of a cascade';
COMMENT ON COLUMN intercompany_transfers.hop_number IS 'Order in cascade chain (1st hop, 2nd hop, etc.)';
COMMENT ON COLUMN intercompany_transfers.commission IS 'Commission taken by intermediate company';

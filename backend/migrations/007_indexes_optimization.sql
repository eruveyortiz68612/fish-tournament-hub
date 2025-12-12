-- Migration 007: Performance Optimization Indexes
-- Treasury Holding System
-- Created: 2024-12-04

-- Additional composite indexes for common queries

-- Invoices: Find unpaid invoices for a company
CREATE INDEX idx_invoices_company_status ON intercompany_invoices(billable_company_id, payment_status)
    WHERE payment_status = 'pending';

-- Transfers: Find unreconciled transfers
CREATE INDEX idx_transfers_company_reconciled ON intercompany_transfers(target_company_id, reconciled)
    WHERE reconciled = false;

-- Deposits: Find unmatched deposits for a company
CREATE INDEX idx_deposits_company_unmatched ON bank_deposits(company_id, matched)
    WHERE matched = false;

-- Cascade chains: Get all transfers in a chain sorted by hop
CREATE INDEX idx_transfers_chain_hop ON intercompany_transfers(chain_id, hop_number)
    WHERE chain_id IS NOT NULL;

-- Company hierarchy: Common path queries
CREATE INDEX idx_companies_path_pattern ON companies(path text_pattern_ops);

-- Date range queries for reports
CREATE INDEX idx_invoices_date_range ON intercompany_invoices(invoice_date, payment_status);
CREATE INDEX idx_transfers_date_range ON intercompany_transfers(transfer_date, source_company_id);
CREATE INDEX idx_deposits_date_range ON bank_deposits(deposit_date, company_id);

-- Full-text search on company names (optional, for autocomplete)
CREATE INDEX idx_companies_name_trgm ON companies USING gin(name gin_trgm_ops);

-- Enable trigram extension for fuzzy search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

COMMENT ON INDEX idx_invoices_company_status IS 'Fast lookup for pending invoices by company';
COMMENT ON INDEX idx_transfers_company_reconciled IS 'Fast lookup for unreconciled transfers';
COMMENT ON INDEX idx_deposits_company_unmatched IS 'Fast lookup for unmatched deposits';

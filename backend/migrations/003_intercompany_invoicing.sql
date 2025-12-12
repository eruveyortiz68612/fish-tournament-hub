-- Migration 003: Inter-Company Invoicing
-- Treasury Holding System
-- Created: 2024-12-04

-- Inter-company invoices
CREATE TABLE intercompany_invoices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_number VARCHAR(50) UNIQUE NOT NULL,
    biller_company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
    billable_company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
    amount DECIMAL(15, 2) NOT NULL CHECK (amount > 0),
    service_description TEXT NOT NULL,
    invoice_date DATE NOT NULL,
    due_date DATE NOT NULL,
    payment_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'cancelled')),
    payment_date DATE,
    related_transfer_id UUID, -- FK added later after transfers table exists
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT check_due_date CHECK (due_date >= invoice_date),
    CONSTRAINT check_different_companies CHECK (biller_company_id != billable_company_id),
    CONSTRAINT check_payment_date CHECK (
        (payment_status = 'paid' AND payment_date IS NOT NULL) OR
        (payment_status != 'paid' AND payment_date IS NULL)
    )
);

-- Indexes
CREATE INDEX idx_invoices_biller ON intercompany_invoices(biller_company_id);
CREATE INDEX idx_invoices_billable ON intercompany_invoices(billable_company_id);
CREATE INDEX idx_invoices_status ON intercompany_invoices(payment_status);
CREATE INDEX idx_invoices_date ON intercompany_invoices(invoice_date);
CREATE INDEX idx_invoices_due ON intercompany_invoices(due_date);

-- Function to auto-generate invoice number
CREATE OR REPLACE FUNCTION generate_invoice_number()
RETURNS TRIGGER AS $$
DECLARE
    year_part VARCHAR(4);
    sequence_num INTEGER;
    new_number VARCHAR(50);
BEGIN
    year_part := TO_CHAR(NEW.invoice_date, 'YYYY');

    SELECT COALESCE(MAX(CAST(SUBSTRING(invoice_number FROM 10) AS INTEGER)), 0) + 1
    INTO sequence_num
    FROM intercompany_invoices
    WHERE invoice_number LIKE 'INV-' || year_part || '-%';

    new_number := 'INV-' || year_part || '-' || LPAD(sequence_num::TEXT, 4, '0');
    NEW.invoice_number := new_number;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for auto-generating invoice numbers
CREATE TRIGGER trigger_generate_invoice_number
    BEFORE INSERT ON intercompany_invoices
    FOR EACH ROW
    WHEN (NEW.invoice_number IS NULL OR NEW.invoice_number = '')
    EXECUTE FUNCTION generate_invoice_number();

COMMENT ON TABLE intercompany_invoices IS 'Invoices between companies in the holding';
COMMENT ON COLUMN intercompany_invoices.related_transfer_id IS 'Optional link to the transfer that paid this invoice';

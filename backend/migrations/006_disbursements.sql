-- Migration 006: Disbursements and Employees
-- Treasury Holding System
-- Created: 2024-12-04

-- Employees (loan recipients)
CREATE TABLE employees (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    rfc VARCHAR(13) NOT NULL,
    nss VARCHAR(11),
    curp VARCHAR(18),
    payer_company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
    bank_name VARCHAR(100) NOT NULL,
    clabe VARCHAR(18) NOT NULL CHECK (LENGTH(clabe) = 18),
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (rfc, payer_company_id)
);

-- Disbursements (batch payments to employees)
CREATE TABLE disbursements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    payer_company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
    total_amount DECIMAL(15, 2) NOT NULL CHECK (total_amount > 0),
    employee_count INTEGER NOT NULL CHECK (employee_count > 0),
    disbursement_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'confirmed', 'failed')),
    confirmation_file TEXT, -- Path to bank confirmation file
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Disbursement items (individual employee payments)
CREATE TABLE disbursement_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    disbursement_id UUID NOT NULL REFERENCES disbursements(id) ON DELETE CASCADE,
    employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE RESTRICT,
    amount DECIMAL(15, 2) NOT NULL CHECK (amount > 0),
    concept VARCHAR(255) NOT NULL,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes
CREATE INDEX idx_employees_payer ON employees(payer_company_id);
CREATE INDEX idx_employees_active ON employees(active);
CREATE INDEX idx_employees_rfc ON employees(rfc);

CREATE INDEX idx_disbursements_payer ON disbursements(payer_company_id);
CREATE INDEX idx_disbursements_date ON disbursements(disbursement_date);
CREATE INDEX idx_disbursements_status ON disbursements(status);

CREATE INDEX idx_disbursement_items_disbursement ON disbursement_items(disbursement_id);
CREATE INDEX idx_disbursement_items_employee ON disbursement_items(employee_id);

COMMENT ON TABLE employees IS 'Employees who receive loan disbursements from pagadora companies';
COMMENT ON TABLE disbursements IS 'Batch disbursements to multiple employees';
COMMENT ON TABLE disbursement_items IS 'Individual payments within a disbursement batch';

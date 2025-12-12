-- Migration 002: Company Hierarchy
-- Treasury Holding System
-- Created: 2024-12-04

-- Companies table
CREATE TABLE companies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    rfc VARCHAR(13) UNIQUE NOT NULL,
    legal_name VARCHAR(500) NOT NULL,
    company_level INTEGER NOT NULL CHECK (company_level >= 0),
    level_name VARCHAR(100) NOT NULL,
    parent_company_id UUID REFERENCES companies(id) ON DELETE RESTRICT,
    path TEXT NOT NULL, -- Materialized path: /parent_id/this_id
    bank_accounts JSONB DEFAULT '[]'::jsonb,
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT check_parent_level CHECK (
        (parent_company_id IS NULL AND company_level = 0) OR
        (parent_company_id IS NOT NULL AND company_level > 0)
    )
);

-- Company hierarchy closure table (for efficient ancestor/descendant queries)
CREATE TABLE company_hierarchy (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    ancestor_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    depth INTEGER NOT NULL CHECK (depth >= 0),
    path TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (company_id, ancestor_id)
);

-- Indexes for performance
CREATE INDEX idx_companies_level ON companies(company_level);
CREATE INDEX idx_companies_parent ON companies(parent_company_id);
CREATE INDEX idx_companies_path ON companies(path);
CREATE INDEX idx_companies_active ON companies(active);

CREATE INDEX idx_hierarchy_company ON company_hierarchy(company_id);
CREATE INDEX idx_hierarchy_ancestor ON company_hierarchy(ancestor_id);
CREATE INDEX idx_hierarchy_depth ON company_hierarchy(depth);

-- Function to update hierarchy on insert/update
CREATE OR REPLACE FUNCTION update_company_hierarchy()
RETURNS TRIGGER AS $$
BEGIN
    -- Delete existing hierarchy entries for this company
    DELETE FROM company_hierarchy WHERE company_id = NEW.id;

    -- Insert self-reference (depth 0)
    INSERT INTO company_hierarchy (company_id, ancestor_id, depth, path)
    VALUES (NEW.id, NEW.id, 0, NEW.path);

    -- Insert ancestors if has parent
    IF NEW.parent_company_id IS NOT NULL THEN
        INSERT INTO company_hierarchy (company_id, ancestor_id, depth, path)
        SELECT NEW.id, ancestor_id, depth + 1, NEW.path
        FROM company_hierarchy
        WHERE company_id = NEW.parent_company_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to maintain hierarchy
CREATE TRIGGER trigger_update_company_hierarchy
    AFTER INSERT OR UPDATE OF parent_company_id, path ON companies
    FOR EACH ROW
    EXECUTE FUNCTION update_company_hierarchy();

COMMENT ON TABLE companies IS 'Companies in the holding structure';
COMMENT ON COLUMN companies.path IS 'Materialized path for efficient descendant queries';
COMMENT ON TABLE company_hierarchy IS 'Closure table for ancestor/descendant relationships';

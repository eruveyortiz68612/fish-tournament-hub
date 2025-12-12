const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3002/api';

interface ApiOptions {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    body?: unknown;
    headers?: Record<string, string>;
}

async function api<T>(endpoint: string, options: ApiOptions = {}): Promise<T> {
    const { method = 'GET', body, headers = {} } = options;

    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;

    const config: RequestInit = {
        method,
        headers: {
            'Content-Type': 'application/json',
            ...(token && { Authorization: `Bearer ${token}` }),
            ...headers,
        },
    };

    if (body) {
        config.body = JSON.stringify(body);
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, config);

    if (!response.ok) {
        const error = await response.json().catch(() => ({ message: 'Error desconocido' }));
        throw new Error(error.message || `HTTP ${response.status}`);
    }

    return response.json();
}

// Auth
export const authApi = {
    login: (email: string, password: string) =>
        api<{ token: string; user: { id: string; email: string; role: string } }>('/auth/login', {
            method: 'POST',
            body: { email, password },
        }),
    register: (data: { email: string; password: string; name: string }) =>
        api('/auth/register', { method: 'POST', body: data }),
};

// Companies
export const companiesApi = {
    getTree: () => api<{ companies: unknown[] }>('/hierarchy/companies/tree'),
    getAll: () => api<{ companies: unknown[] }>('/hierarchy/companies'),
    create: (data: unknown) => api('/hierarchy/companies', { method: 'POST', body: data }),
};

// Invoices
export const invoicesApi = {
    getAll: () => api<{ invoices: unknown[] }>('/invoices'),
    getPayable: (companyId: string) => api(`/invoices/company/${companyId}/payable`),
    getReceivable: (companyId: string) => api(`/invoices/company/${companyId}/receivable`),
    create: (data: unknown) => api('/invoices', { method: 'POST', body: data }),
    markPaid: (id: string) => api(`/invoices/${id}/mark-paid`, { method: 'POST' }),
    getConsolidated: () => api('/invoices/consolidated'),
};

// Reconciliation
export const reconciliationApi = {
    uploadStatement: (formData: FormData) => api<{ statementId: string }>('/reconciliation/upload-statement', {
        method: 'POST',
        body: formData,
        // When using FormData, let browser set Content-Type
        headers: {
            'Content-Type': undefined as any // Hack to remove it from default headers
        }
    } as any),
    processStatement: (statementId: string) => api(`/reconciliation/process/${statementId}`, { method: 'POST' }),
    getStatus: (companyId: string) => api(`/reconciliation/status/${companyId}`),
};

// Transfers
export const transfersApi = {
    cascade: (data: unknown) => api('/transfers/cascade', { method: 'POST', body: data }),
    create: (data: unknown) => api('/transfers', { method: 'POST', body: data }),
    getChain: (chainId: string) => api(`/transfers/chain/${chainId}`),
    getTransfersByCompany: (companyId: string) => api(`/transfers?companyId=${companyId}`),
};

// Reports
export const reportsApi = {
    cashFlowWaterfall: () => api('/reports/cash-flow-waterfall'),
    levelsBalance: () => api('/reports/levels-balance'),
};

export default api;

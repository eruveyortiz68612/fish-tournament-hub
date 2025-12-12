'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Building2,
    ChevronRight,
    ChevronDown,
    MoreHorizontal,
    Briefcase,
    Store,
    Landmark
} from 'lucide-react';
import { Button } from '@/components/ui/Button';

// Types based on backend hierarchyService.js
export interface CompanyNode {
    id: string;
    name: string;
    rfc?: string;
    level_name: 'Holding' | 'Sub-Holding' | 'Operadora' | 'Razón Social' | 'Sucursal' | string;
    company_level: number;
    children?: CompanyNode[];
}

const getIcon = (level: number) => {
    switch (level) {
        case 0: return <Landmark className="h-5 w-5 text-purple-600" />;
        case 1: return <Briefcase className="h-5 w-5 text-blue-600" />;
        case 2: return <Building2 className="h-5 w-5 text-emerald-600" />;
        case 3: return <Store className="h-5 w-5 text-amber-600" />;
        default: return <Building2 className="h-4 w-4 text-slate-500" />;
    }
};

const TreeNode = ({ node }: { node: CompanyNode }) => {
    const [isOpen, setIsOpen] = useState(true);
    const hasChildren = node.children && node.children.length > 0;

    return (
        <div className="relative">
            {/* Visual connector line for nested items */}
            <div className="flex items-center group">
                {/* Expand Toggle */}
                <button
                    onClick={() => setIsOpen(!isOpen)}
                    className={`p-1 rounded-md hover:bg-slate-100 transition-colors mr-2 ${hasChildren ? 'visible' : 'invisible'}`}
                >
                    {isOpen ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}
                </button>

                {/* Card Content */}
                <div className="flex-1 flex items-center justify-between p-3 bg-white border border-slate-200 rounded-lg shadow-sm hover:shadow-md hover:border-emerald-500 transition-all cursor-default">
                    <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg bg-slate-50`}>
                            {getIcon(node.company_level)}
                        </div>
                        <div>
                            <p className="text-sm font-semibold text-slate-900 leading-none">{node.name}</p>
                            <p className="text-xs text-slate-500 mt-1">{node.level_name}</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-4 opacity-0 group-hover:opacity-100 transition-opacity">
                        <div className="text-xs text-slate-400 px-2 py-1 bg-slate-50 rounded border border-slate-100">
                            {node.children?.length || 0} sub-empresas
                        </div>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                            <MoreHorizontal className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            </div>

            {/* Recursive Children Rendering */}
            <AnimatePresence>
                {isOpen && hasChildren && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden ml-6 pl-4 border-l border-slate-200 flex flex-col gap-3 py-3"
                    >
                        {node.children!.map(child => (
                            <TreeNode key={child.id} node={child} />
                        ))}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default function CompanyTree({ data }: { data: CompanyNode[] }) {
    if (!data || data.length === 0) {
        return (
            <div className="text-center py-12 text-slate-400">
                <Building2 className="h-12 w-12 mx-auto mb-3 opacity-20" />
                <p>No hay empresas registradas</p>
            </div>
        );
    }

    return (
        <div className="space-y-4 max-w-4xl mx-auto">
            {data.map(rootNode => (
                <TreeNode key={rootNode.id} node={rootNode} />
            ))}
        </div>
    );
}

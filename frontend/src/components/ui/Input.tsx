'use client';

import { cva, type VariantProps } from "class-variance-authority";

const inputVariants = cva(
    "flex h-10 w-full rounded-md border border-slate-300 bg-transparent py-2 px-3 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
    {
        variants: {},
        defaultVariants: {},
    }
);

interface InputProps
    extends React.InputHTMLAttributes<HTMLInputElement>,
    VariantProps<typeof inputVariants> { }

export const Input = ({ className, ...props }: InputProps) => {
    return (
        <input
            className={inputVariants({ className })}
            {...props}
        />
    );
};

export default Input;

'use client';

import { cva, type VariantProps } from "class-variance-authority";

const buttonVariants = cva(
    "inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none",
    {
        variants: {
            variant: {
                default: "bg-emerald-600 text-white hover:bg-emerald-700",
                destructive: "bg-red-500 text-white hover:bg-red-600",
                outline: "border border-slate-300 hover:bg-slate-100",
                ghost: "hover:bg-slate-100",
            },
            size: {
                default: "h-10 py-2 px-4",
                sm: "h-9 px-3 rounded-md",
                lg: "h-11 px-8 rounded-md",
            },
        },
        defaultVariants: {
            variant: "default",
            size: "default",
        },
    }
);

interface ButtonProps
    extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> { }

export const Button = ({ className, variant, size, ...props }: ButtonProps) => {
    return (
        <button
            className={buttonVariants({ variant, size, className })}
            {...props}
        />
    );
};

export default Button;

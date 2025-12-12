'use client';

import { cva, type VariantProps } from "class-variance-authority";

const loaderVariants = cva(
    "animate-spin rounded-full border-4 border-solid border-current border-r-transparent align-[-0.125em] motion-reduce:animate-[spin_1.5s_linear_infinite]",
    {
        variants: {
            size: {
                default: "h-8 w-8",
                sm: "h-4 w-4",
                lg: "h-12 w-12",
            },
        },
        defaultVariants: {
            size: "default",
        },
    }
);

interface LoaderProps
    extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof loaderVariants> { }

export const Loader2 = ({ className, size, ...props }: LoaderProps) => {
    return (
        <div
            className={loaderVariants({ size, className })}
            role="status"
            {...props}
        />
    );
};

export default Loader2;

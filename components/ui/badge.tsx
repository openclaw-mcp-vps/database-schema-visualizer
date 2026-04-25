import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-[#2f81f7]/40 bg-[#2f81f7]/20 text-[#79c0ff]",
        success: "border-[#3fb950]/40 bg-[#3fb950]/20 text-[#56d364]",
        warning: "border-[#d29922]/40 bg-[#d29922]/20 text-[#f2cc60]",
        outline: "border-[#30363d] bg-transparent text-[#8b949e]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };

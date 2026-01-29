import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

interface TeamAvatarProps {
  logoUrl?: string | null;
  teamName: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  showBorder?: boolean;
  rank?: number;
}

const sizeClasses = {
  sm: "h-8 w-8 text-xs",
  md: "h-12 w-12 text-sm",
  lg: "h-16 w-16 text-lg",
  xl: "h-24 w-24 text-2xl",
};

const borderClasses = {
  1: "ring-4 ring-amber-400 ring-offset-2",
  2: "ring-4 ring-slate-400 ring-offset-2",
  3: "ring-4 ring-amber-600 ring-offset-2",
};

export const TeamAvatar = ({
  logoUrl,
  teamName,
  size = "md",
  className,
  showBorder = false,
  rank,
}: TeamAvatarProps) => {
  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((word) => word[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const getRankBorder = () => {
    if (!showBorder || !rank || rank > 3) return "";
    return borderClasses[rank as 1 | 2 | 3] || "";
  };

  return (
    <Avatar
      className={cn(
        sizeClasses[size],
        getRankBorder(),
        "shadow-md transition-transform hover:scale-105",
        className
      )}
    >
      <AvatarImage
        src={logoUrl || undefined}
        alt={teamName}
        className="object-cover"
      />
      <AvatarFallback
        className={cn(
          "bg-gradient-to-br from-primary to-primary/60 text-white font-bold",
          size === "sm" && "text-[10px]",
          size === "md" && "text-xs",
          size === "lg" && "text-base",
          size === "xl" && "text-xl"
        )}
      >
        {getInitials(teamName)}
      </AvatarFallback>
    </Avatar>
  );
};

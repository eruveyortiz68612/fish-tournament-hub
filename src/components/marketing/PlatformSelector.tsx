import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Twitter, Instagram, Facebook, Video } from "lucide-react";
import { cn } from "@/lib/utils";

type SocialPlatform = "TWITTER" | "INSTAGRAM" | "FACEBOOK" | "TIKTOK";

interface PlatformSelectorProps {
  value: SocialPlatform[];
  onChange: (platforms: SocialPlatform[]) => void;
}

const PLATFORMS: { 
  value: SocialPlatform; 
  label: string; 
  icon: React.ReactNode; 
  color: string;
  bgColor: string;
}[] = [
  { 
    value: "TWITTER", 
    label: "Twitter/X", 
    icon: <Twitter className="h-4 w-4" />, 
    color: "text-white",
    bgColor: "bg-black hover:bg-gray-800"
  },
  { 
    value: "INSTAGRAM", 
    label: "Instagram", 
    icon: <Instagram className="h-4 w-4" />, 
    color: "text-white",
    bgColor: "bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
  },
  { 
    value: "FACEBOOK", 
    label: "Facebook", 
    icon: <Facebook className="h-4 w-4" />, 
    color: "text-white",
    bgColor: "bg-blue-600 hover:bg-blue-700"
  },
  { 
    value: "TIKTOK", 
    label: "TikTok", 
    icon: <Video className="h-4 w-4" />, 
    color: "text-white",
    bgColor: "bg-black hover:bg-gray-800"
  },
];

export const PlatformSelector = ({ value, onChange }: PlatformSelectorProps) => {
  const togglePlatform = (platform: SocialPlatform) => {
    if (value.includes(platform)) {
      onChange(value.filter(p => p !== platform));
    } else {
      onChange([...value, platform]);
    }
  };

  return (
    <div className="space-y-2">
      <Label>Plataformas a publicar</Label>
      <div className="flex flex-wrap gap-2">
        {PLATFORMS.map((platform) => {
          const isSelected = value.includes(platform.value);
          return (
            <Badge
              key={platform.value}
              variant={isSelected ? "default" : "outline"}
              className={cn(
                "cursor-pointer transition-all py-2 px-3",
                isSelected ? platform.bgColor : "hover:bg-muted"
              )}
              onClick={() => togglePlatform(platform.value)}
            >
              <span className={cn(
                "flex items-center gap-2",
                isSelected && platform.color
              )}>
                {platform.icon}
                {platform.label}
              </span>
            </Badge>
          );
        })}
      </div>
      {value.length === 0 && (
        <p className="text-xs text-muted-foreground">
          Selecciona al menos una plataforma
        </p>
      )}
    </div>
  );
};

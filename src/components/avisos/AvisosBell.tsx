import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Megaphone } from "lucide-react";
import { useAvisos } from "@/hooks/useAvisos";

export function AvisosBell() {
  const navigate = useNavigate();
  const { noLeidos, userId } = useAvisos();

  return (
    <Button variant="ghost" size="icon" className="relative" onClick={() => navigate("/avisos")} title="Avisos">
      <Megaphone className="h-5 w-5" />
      {userId && noLeidos > 0 && (
        <Badge variant="destructive" className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs">
          {noLeidos > 9 ? "9+" : noLeidos}
        </Badge>
      )}
    </Button>
  );
}

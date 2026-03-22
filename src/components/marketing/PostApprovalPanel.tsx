import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { 
  ThumbsUp, 
  ThumbsDown, 
  Users, 
  CheckCircle, 
  XCircle,
  Clock,
  Send
} from "lucide-react";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";

interface PostApproval {
  id: string;
  post_id: string;
  user_id: string;
  approved: boolean;
  comentario: string | null;
  created_at: string;
  profiles?: {
    nombre: string;
  };
}

interface Post {
  id: string;
  texto: string;
  media_url: string | null;
  fecha_comprometida: string;
  estatus: string;
  plataformas: string[];
  sponsors?: {
    nombre: string;
  };
}

interface CommitteeMember {
  user_id: string;
  profiles?: {
    nombre: string;
  };
}

interface PostApprovalPanelProps {
  postId: string;
  onApprovalComplete?: () => void;
}

const APPROVAL_THRESHOLD = 0.6; // 60%

export const PostApprovalPanel = ({ postId, onApprovalComplete }: PostApprovalPanelProps) => {
  const [post, setPost] = useState<Post | null>(null);
  const [approvals, setApprovals] = useState<PostApproval[]>([]);
  const [committeeMembers, setCommitteeMembers] = useState<CommitteeMember[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [myVote, setMyVote] = useState<PostApproval | null>(null);
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState(true);
  const [voting, setVoting] = useState(false);

  useEffect(() => {
    fetchData();
  }, [postId]);

  const fetchData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setCurrentUserId(user.id);
      }

      // Fetch post details
      const { data: postData, error: postError } = await supabase
        .from("posts")
        .select("*, sponsors(nombre)")
        .eq("id", postId)
        .maybeSingle();

      if (postError) throw postError;
      setPost(postData as Post | null);

      // Fetch approvals
      const { data: approvalsData, error: approvalsError } = await supabase
        .from("post_approvals")
        .select("*")
        .eq("post_id", postId);

      if (approvalsError) throw approvalsError;
      
      // Get profile names for approvals
      const approvalsList: PostApproval[] = [];
      if (approvalsData) {
        for (const approval of approvalsData) {
          const { data: profileData } = await supabase
            .from("profiles")
            .select("nombre")
            .eq("user_id", approval.user_id)
            .maybeSingle();
          
          approvalsList.push({
            ...approval,
            profiles: profileData || undefined,
          });
        }
      }
      setApprovals(approvalsList);

      // Find current user's vote
      if (user && approvalsList.length > 0) {
        const userVote = approvalsList.find(a => a.user_id === user.id);
        setMyVote(userVote || null);
        if (userVote?.comentario) {
          setComment(userVote.comentario);
        }
      }

      // Fetch committee members from comite_aprobacion table
      const { data: membersData, error: membersError } = await supabase
        .from("comite_aprobacion")
        .select("user_id");

      if (membersError) throw membersError;
      
      // Deduplicate by user_id and get profiles
      const membersList: CommitteeMember[] = [];
      const seenUserIds = new Set<string>();
      
      if (membersData) {
        for (const member of membersData) {
          if (!seenUserIds.has(member.user_id)) {
            seenUserIds.add(member.user_id);
            const { data: profileData } = await supabase
              .from("profiles")
              .select("nombre")
              .eq("user_id", member.user_id)
              .maybeSingle();
            
            membersList.push({
              user_id: member.user_id,
              profiles: profileData || undefined,
            });
          }
        }
      }
      
      setCommitteeMembers(membersList);
    } catch (error) {
      console.error("Error fetching approval data:", error);
      toast.error("Error al cargar datos de aprobación");
    } finally {
      setLoading(false);
    }
  };

  const handleVote = async (approved: boolean) => {
    if (!currentUserId) {
      toast.error("Debes iniciar sesión para votar");
      return;
    }

    setVoting(true);
    try {
      if (myVote) {
        // Update existing vote
        const { error } = await supabase
          .from("post_approvals")
          .update({ 
            approved, 
            comentario: comment || null 
          })
          .eq("id", myVote.id);

        if (error) throw error;
      } else {
        // Insert new vote
        const { error } = await supabase
          .from("post_approvals")
          .insert({
            post_id: postId,
            user_id: currentUserId,
            approved,
            comentario: comment || null,
          });

        if (error) throw error;
      }

      toast.success(approved ? "Voto a favor registrado" : "Voto en contra registrado");
      await fetchData();
      
      // Check if threshold reached
      await checkAndTriggerPublication();
    } catch (error: any) {
      console.error("Error voting:", error);
      toast.error(error.message || "Error al votar");
    } finally {
      setVoting(false);
    }
  };

  const checkAndTriggerPublication = async () => {
    // Refetch latest approvals and committee members fresh
    const [{ data: latestApprovals }, { data: latestMembers }] = await Promise.all([
      supabase.from("post_approvals").select("*").eq("post_id", postId),
      supabase.from("comite_aprobacion").select("user_id"),
    ]);

    if (!latestApprovals || !latestMembers || latestMembers.length === 0) return;

    // Deduplicate members
    const uniqueMembers = new Set(latestMembers.map(m => m.user_id));
    const totalMembers = uniqueMembers.size;
    const approvalCount = latestApprovals.filter(a => a.approved).length;
    const approvalRate = approvalCount / totalMembers;

    if (approvalRate >= APPROVAL_THRESHOLD) {
      // Check current post status to avoid duplicate updates
      const { data: currentPost } = await supabase
        .from("posts")
        .select("estatus")
        .eq("id", postId)
        .maybeSingle();

      if (currentPost?.estatus === "aprobado") return;

      const { error } = await supabase
        .from("posts")
        .update({ estatus: "aprobado" })
        .eq("id", postId);

      if (!error) {
        toast.success("¡Post aprobado! Se programará la publicación automática.");
        
        try {
          await supabase.functions.invoke("publish-social-post", {
            body: { postId }
          });
        } catch (pubError) {
          console.error("Error triggering publication:", pubError);
        }
        
        onApprovalComplete?.();
        await fetchData();
      }
    }
  };

  if (loading) {
    return <div className="text-center py-4 text-muted-foreground">Cargando...</div>;
  }

  if (!post) {
    return <div className="text-center py-4 text-muted-foreground">Post no encontrado</div>;
  }

  const approvalCount = approvals.filter(a => a.approved).length;
  const rejectionCount = approvals.filter(a => !a.approved).length;
  const totalVotes = approvals.length;
  const approvalRate = committeeMembers.length > 0 
    ? (approvalCount / committeeMembers.length) * 100 
    : 0;
  const isApproved = approvalRate >= APPROVAL_THRESHOLD * 100;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex justify-between items-start">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <Users className="h-5 w-5" />
              Aprobación del Comité
            </CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              Se requiere 60% de aprobación para publicar automáticamente
            </p>
          </div>
          <Badge variant={isApproved ? "default" : "outline"}>
            {isApproved ? (
              <>
                <CheckCircle className="h-3 w-3 mr-1" />
                Aprobado
              </>
            ) : (
              <>
                <Clock className="h-3 w-3 mr-1" />
                Pendiente
              </>
            )}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Progress */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Progreso de aprobación</span>
            <span className="font-medium">{approvalRate.toFixed(0)}% ({approvalCount}/{committeeMembers.length})</span>
          </div>
          <Progress 
            value={approvalRate} 
            className="h-3"
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <ThumbsUp className="h-3 w-3 text-green-500" />
              {approvalCount} a favor
            </span>
            <span className="flex items-center gap-1">
              <ThumbsDown className="h-3 w-3 text-red-500" />
              {rejectionCount} en contra
            </span>
          </div>
        </div>

        {/* Vote buttons - only for committee members */}
        {currentUserId && !isApproved && committeeMembers.some(m => m.user_id === currentUserId) && (
          <div className="space-y-3 pt-2 border-t">
            <Textarea
              placeholder="Comentario opcional..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={2}
              className="text-sm"
            />
            <div className="flex gap-2">
              <Button
                onClick={() => handleVote(true)}
                disabled={voting}
                className="flex-1"
                variant={myVote?.approved === true ? "default" : "outline"}
              >
                <ThumbsUp className="h-4 w-4 mr-2" />
                Aprobar
              </Button>
              <Button
                onClick={() => handleVote(false)}
                disabled={voting}
                className="flex-1"
                variant={myVote?.approved === false ? "destructive" : "outline"}
              >
                <ThumbsDown className="h-4 w-4 mr-2" />
                Rechazar
              </Button>
            </div>
            {myVote && (
              <p className="text-xs text-muted-foreground text-center">
                Ya votaste: {myVote.approved ? "A favor" : "En contra"}. Puedes cambiar tu voto.
              </p>
            )}
          </div>
        )}

        {/* Votes list */}
        {approvals.length > 0 && (
          <div className="pt-2 border-t space-y-2">
            <p className="text-sm font-medium">Votos registrados:</p>
            <div className="space-y-2 max-h-32 overflow-y-auto">
              {approvals.map((approval) => (
                <div 
                  key={approval.id} 
                  className="flex items-center gap-2 text-sm p-2 bg-muted/50 rounded"
                >
                  <Avatar className="h-6 w-6">
                    <AvatarFallback className="text-xs">
                      {(approval.profiles?.nombre || "U").charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="flex-1 truncate">
                    {approval.profiles?.nombre || "Usuario"}
                  </span>
                  {approval.approved ? (
                    <CheckCircle className="h-4 w-4 text-green-500" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-500" />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Committee members who haven't voted */}
        {committeeMembers.length > totalVotes && (
          <div className="pt-2 border-t">
            <p className="text-xs text-muted-foreground">
              Pendientes de votar: {committeeMembers.length - totalVotes} miembros
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

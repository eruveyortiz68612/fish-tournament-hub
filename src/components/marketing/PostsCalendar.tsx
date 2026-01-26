import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Calendar, Plus, Edit, Trash2, ExternalLink, Clock, CheckCircle, AlertCircle, Users, Image, Video } from "lucide-react";
import { toast } from "sonner";
import { format, parseISO, isAfter, isBefore, addDays } from "date-fns";
import { es } from "date-fns/locale";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { MediaUploader } from "./MediaUploader";
import { PlatformSelector } from "./PlatformSelector";
import { PostApprovalPanel } from "./PostApprovalPanel";

type SocialPlatform = "TWITTER" | "INSTAGRAM" | "FACEBOOK" | "TIKTOK";

interface Post {
  id: string;
  sponsor_id: string;
  texto: string;
  media_url: string | null;
  fecha_comprometida: string;
  estatus: string;
  publicado_url: string | null;
  plataformas: SocialPlatform[];
  created_at: string;
  sponsors?: {
    nombre: string;
  };
}

interface Sponsor {
  id: string;
  nombre: string;
}

const ESTATUS_OPTIONS = [
  { value: "pendiente", label: "Pendiente", color: "outline" },
  { value: "en_diseno", label: "En Diseño", color: "secondary" },
  { value: "aprobado", label: "Aprobado", color: "default" },
  { value: "publicado", label: "Publicado", color: "default" },
];

const PLATFORM_ICONS: Record<SocialPlatform, React.ReactNode> = {
  TWITTER: <span className="text-xs">𝕏</span>,
  INSTAGRAM: <span className="text-xs">IG</span>,
  FACEBOOK: <span className="text-xs">FB</span>,
  TIKTOK: <span className="text-xs">TT</span>,
};

export const PostsCalendar = () => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [sponsors, setSponsors] = useState<Sponsor[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [approvalDialogOpen, setApprovalDialogOpen] = useState(false);
  const [selectedPostForApproval, setSelectedPostForApproval] = useState<string | null>(null);
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [formData, setFormData] = useState({
    sponsor_id: "",
    texto: "",
    media_url: null as string | null,
    fecha_comprometida: new Date(),
    estatus: "pendiente",
    publicado_url: "",
    plataformas: [] as SocialPlatform[],
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [postsRes, sponsorsRes] = await Promise.all([
        supabase
          .from("posts")
          .select("*, sponsors(nombre)")
          .order("fecha_comprometida", { ascending: true }),
        supabase.from("sponsors").select("id, nombre").order("nombre"),
      ]);

      if (postsRes.error) throw postsRes.error;
      if (sponsorsRes.error) throw sponsorsRes.error;

      // Cast the data to include plataformas
      const postsData = (postsRes.data || []).map(post => ({
        ...post,
        plataformas: (post.plataformas || []) as SocialPlatform[],
      }));

      setPosts(postsData);
      setSponsors(sponsorsRes.data || []);
    } catch (error: any) {
      console.error("Error al cargar datos:", error);
      toast.error("Error al cargar posts");
    } finally {
      setLoading(false);
    }
  };

  const openCreateDialog = () => {
    setEditingPost(null);
    setFormData({
      sponsor_id: sponsors[0]?.id || "",
      texto: "",
      media_url: null,
      fecha_comprometida: new Date(),
      estatus: "pendiente",
      publicado_url: "",
      plataformas: [],
    });
    setDialogOpen(true);
  };

  const openEditDialog = (post: Post) => {
    setEditingPost(post);
    setFormData({
      sponsor_id: post.sponsor_id,
      texto: post.texto,
      media_url: post.media_url,
      fecha_comprometida: parseISO(post.fecha_comprometida),
      estatus: post.estatus,
      publicado_url: post.publicado_url || "",
      plataformas: post.plataformas || [],
    });
    setDialogOpen(true);
  };

  const openApprovalDialog = (postId: string) => {
    setSelectedPostForApproval(postId);
    setApprovalDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formData.sponsor_id || !formData.texto) {
      toast.error("Por favor completa los campos obligatorios");
      return;
    }

    if (formData.plataformas.length === 0) {
      toast.error("Selecciona al menos una plataforma");
      return;
    }

    try {
      const postData = {
        sponsor_id: formData.sponsor_id,
        texto: formData.texto,
        media_url: formData.media_url || null,
        fecha_comprometida: format(formData.fecha_comprometida, "yyyy-MM-dd"),
        estatus: formData.estatus,
        publicado_url: formData.publicado_url || null,
        plataformas: formData.plataformas,
      };

      if (editingPost) {
        const { error } = await supabase
          .from("posts")
          .update(postData)
          .eq("id", editingPost.id);

        if (error) throw error;
        toast.success("Post actualizado");
      } else {
        const { error } = await supabase
          .from("posts")
          .insert(postData);

        if (error) throw error;
        toast.success("Post creado");
      }

      fetchData();
      setDialogOpen(false);
    } catch (error: any) {
      console.error("Error al guardar post:", error);
      toast.error(error.message || "Error al guardar");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("¿Estás seguro de eliminar este post?")) return;

    try {
      const { error } = await supabase
        .from("posts")
        .delete()
        .eq("id", id);

      if (error) throw error;
      toast.success("Post eliminado");
      fetchData();
    } catch (error: any) {
      console.error("Error al eliminar:", error);
      toast.error("Error al eliminar post");
    }
  };

  const updateEstatus = async (postId: string, newEstatus: string) => {
    try {
      const { error } = await supabase
        .from("posts")
        .update({ estatus: newEstatus })
        .eq("id", postId);

      if (error) throw error;
      fetchData();
      toast.success("Estatus actualizado");
    } catch (error) {
      toast.error("Error al actualizar estatus");
    }
  };

  const isPostOverdue = (post: Post) => {
    return post.estatus !== "publicado" && isBefore(parseISO(post.fecha_comprometida), new Date());
  };

  const isPostUpcoming = (post: Post) => {
    const fecha = parseISO(post.fecha_comprometida);
    return post.estatus !== "publicado" && 
           isAfter(fecha, new Date()) && 
           isBefore(fecha, addDays(new Date(), 3));
  };

  // Group posts by status for kanban-like view
  const groupedPosts = {
    pendiente: posts.filter(p => p.estatus === "pendiente"),
    en_diseno: posts.filter(p => p.estatus === "en_diseno"),
    aprobado: posts.filter(p => p.estatus === "aprobado"),
    publicado: posts.filter(p => p.estatus === "publicado"),
  };

  if (loading) {
    return <div className="text-center py-8 text-muted-foreground">Cargando posts...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-semibold flex items-center gap-2">
          <Calendar className="h-6 w-6" />
          Calendario de Posts ({posts.length})
        </h2>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={openCreateDialog} disabled={sponsors.length === 0}>
              <Plus className="h-4 w-4 mr-2" />
              Nuevo Post
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingPost ? "Editar Post" : "Nuevo Post"}</DialogTitle>
              <DialogDescription>
                {editingPost ? "Modifica el post comprometido" : "Programa un nuevo post para un sponsor"}
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label>Sponsor *</Label>
                <Select
                  value={formData.sponsor_id}
                  onValueChange={(v) => setFormData({ ...formData, sponsor_id: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecciona un sponsor" />
                  </SelectTrigger>
                  <SelectContent>
                    {sponsors.map(s => (
                      <SelectItem key={s.id} value={s.id}>{s.nombre}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Texto / Descripción *</Label>
                <Textarea
                  value={formData.texto}
                  onChange={(e) => setFormData({ ...formData, texto: e.target.value })}
                  placeholder="Descripción del post a publicar..."
                  rows={3}
                />
              </div>

              {/* Media Upload */}
              <div className="space-y-2">
                <Label>Media (Imagen o Video)</Label>
                <MediaUploader
                  value={formData.media_url}
                  onChange={(url) => setFormData({ ...formData, media_url: url })}
                />
              </div>

              {/* Platform Selector */}
              <PlatformSelector
                value={formData.plataformas}
                onChange={(platforms) => setFormData({ ...formData, plataformas: platforms })}
              />

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Fecha Comprometida *</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal",
                          !formData.fecha_comprometida && "text-muted-foreground"
                        )}
                      >
                        <Calendar className="mr-2 h-4 w-4" />
                        {formData.fecha_comprometida 
                          ? format(formData.fecha_comprometida, "PPP", { locale: es })
                          : "Selecciona fecha"
                        }
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <CalendarComponent
                        mode="single"
                        selected={formData.fecha_comprometida}
                        onSelect={(date) => date && setFormData({ ...formData, fecha_comprometida: date })}
                        initialFocus
                        className="pointer-events-auto"
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="space-y-2">
                  <Label>Estatus</Label>
                  <Select
                    value={formData.estatus}
                    onValueChange={(v) => setFormData({ ...formData, estatus: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ESTATUS_OPTIONS.map(o => (
                        <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {formData.estatus === "publicado" && (
                <div className="space-y-2">
                  <Label>URL del Post Publicado</Label>
                  <input
                    type="text"
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    value={formData.publicado_url}
                    onChange={(e) => setFormData({ ...formData, publicado_url: e.target.value })}
                    placeholder="https://facebook.com/..."
                  />
                </div>
              )}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleSave}>
                {editingPost ? "Guardar Cambios" : "Crear Post"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {sponsors.length === 0 && (
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-muted-foreground">
              Primero debes agregar sponsors para poder crear posts
            </p>
          </CardContent>
        </Card>
      )}

      {/* Kanban-style columns */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {ESTATUS_OPTIONS.map((statusOption) => (
          <div key={statusOption.value} className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-medium text-sm">{statusOption.label}</h3>
              <Badge variant="outline" className="text-xs">
                {groupedPosts[statusOption.value as keyof typeof groupedPosts]?.length || 0}
              </Badge>
            </div>
            <div className="space-y-2 min-h-[200px] bg-muted/30 rounded-lg p-2">
              {groupedPosts[statusOption.value as keyof typeof groupedPosts]?.map((post) => {
                const sponsorName = (post as any).sponsors?.nombre || "Sponsor";
                const overdue = isPostOverdue(post);
                const upcoming = isPostUpcoming(post);
                const hasMedia = !!post.media_url;
                const isVideo = post.media_url?.includes(".mp4") || post.media_url?.includes(".mov");

                return (
                  <Card 
                    key={post.id} 
                    className={cn(
                      "cursor-pointer hover:shadow-md transition-shadow",
                      overdue && "border-destructive/50 bg-destructive/5",
                      upcoming && "border-warning/50 bg-warning/5"
                    )}
                  >
                    <CardContent className="p-3 space-y-2">
                      <div className="flex justify-between items-start">
                        <div className="flex items-center gap-1">
                          <Badge variant="secondary" className="text-xs">
                            {sponsorName}
                          </Badge>
                          {hasMedia && (
                            isVideo ? <Video className="h-3 w-3 text-muted-foreground" /> 
                                    : <Image className="h-3 w-3 text-muted-foreground" />
                          )}
                        </div>
                        <div className="flex gap-1">
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-6 w-6"
                            onClick={() => openEditDialog(post)}
                          >
                            <Edit className="h-3 w-3" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-6 w-6 text-destructive"
                            onClick={() => handleDelete(post.id)}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>

                      {/* Media preview thumbnail */}
                      {post.media_url && (
                        <div className="rounded overflow-hidden bg-muted h-16">
                          {isVideo ? (
                            <video 
                              src={post.media_url} 
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <img 
                              src={post.media_url} 
                              alt="Preview" 
                              className="w-full h-full object-cover"
                            />
                          )}
                        </div>
                      )}
                      
                      <p className="text-xs line-clamp-2">{post.texto}</p>

                      {/* Platforms */}
                      {post.plataformas && post.plataformas.length > 0 && (
                        <div className="flex gap-1">
                          {post.plataformas.map(p => (
                            <Badge key={p} variant="outline" className="text-[10px] px-1 py-0">
                              {PLATFORM_ICONS[p]}
                            </Badge>
                          ))}
                        </div>
                      )}
                      
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span className={cn(
                          "flex items-center gap-1",
                          overdue && "text-destructive",
                          upcoming && "text-warning"
                        )}>
                          {overdue && <AlertCircle className="h-3 w-3" />}
                          {upcoming && <Clock className="h-3 w-3" />}
                          {format(parseISO(post.fecha_comprometida), "dd MMM", { locale: es })}
                        </span>
                        {post.publicado_url && (
                          <a 
                            href={post.publicado_url} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-primary hover:underline flex items-center gap-1"
                          >
                            <ExternalLink className="h-3 w-3" />
                            Ver
                          </a>
                        )}
                      </div>

                      {/* Approval button for en_diseno status */}
                      {statusOption.value === "en_diseno" && (
                        <Button 
                          size="sm" 
                          variant="outline" 
                          className="w-full h-7 text-xs"
                          onClick={() => openApprovalDialog(post.id)}
                        >
                          <Users className="h-3 w-3 mr-1" />
                          Solicitar Aprobación
                        </Button>
                      )}

                      {statusOption.value !== "publicado" && statusOption.value !== "en_diseno" && (
                        <Select
                          value={post.estatus}
                          onValueChange={(v) => updateEstatus(post.id, v)}
                        >
                          <SelectTrigger className="h-7 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {ESTATUS_OPTIONS.map(o => (
                              <SelectItem key={o.value} value={o.value} className="text-xs">
                                {o.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
              
              {(groupedPosts[statusOption.value as keyof typeof groupedPosts]?.length || 0) === 0 && (
                <p className="text-xs text-muted-foreground text-center py-8">
                  Sin posts
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Approval Dialog */}
      <Dialog open={approvalDialogOpen} onOpenChange={setApprovalDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Aprobación del Comité</DialogTitle>
            <DialogDescription>
              Los miembros del comité (Marketing + Admin) pueden votar para aprobar este post
            </DialogDescription>
          </DialogHeader>
          {selectedPostForApproval && (
            <PostApprovalPanel 
              postId={selectedPostForApproval} 
              onApprovalComplete={() => {
                setApprovalDialogOpen(false);
                fetchData();
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

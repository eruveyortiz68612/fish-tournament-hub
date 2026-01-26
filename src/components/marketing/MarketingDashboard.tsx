import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { BarChart3, DollarSign, Users, Calendar, CheckCircle, AlertCircle, TrendingUp } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

interface DashboardStats {
  totalSponsors: number;
  totalComprometido: number;
  totalCobrado: number;
  porcentajeCobrado: number;
  totalPosts: number;
  postsPublicados: number;
  postsPendientes: number;
  postsVencidos: number;
  entregablesTotales: number;
  entregablesCompletados: number;
  sponsorsByPaquete: { name: string; value: number; monto: number }[];
  postsByMonth: { month: string; pendiente: number; publicado: number }[];
}

const COLORS = ["hsl(var(--primary))", "hsl(var(--secondary))", "hsl(var(--muted-foreground))", "hsl(var(--warning))"];

export const MarketingDashboard = () => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const [sponsorsRes, postsRes] = await Promise.all([
        supabase.from("sponsors").select("*"),
        supabase.from("posts").select("*"),
      ]);

      if (sponsorsRes.error) throw sponsorsRes.error;
      if (postsRes.error) throw postsRes.error;

      const sponsors = sponsorsRes.data || [];
      const posts = postsRes.data || [];

      // Calculate sponsor stats
      const totalComprometido = sponsors.reduce((sum, s) => sum + (s.monto_comprometido || 0), 0);
      const totalCobrado = sponsors.reduce((sum, s) => sum + (s.cobrado || 0), 0);
      
      // Calculate entregables
      let entregablesTotales = 0;
      let entregablesCompletados = 0;
      sponsors.forEach(s => {
        const entregables = Array.isArray(s.entregables_json) ? s.entregables_json : [];
        entregablesTotales += entregables.length;
        entregablesCompletados += entregables.filter((e: any) => e.completado).length;
      });

      // Group sponsors by paquete
      const paqueteGroups: { [key: string]: { count: number; monto: number } } = {};
      sponsors.forEach(s => {
        if (!paqueteGroups[s.paquete]) {
          paqueteGroups[s.paquete] = { count: 0, monto: 0 };
        }
        paqueteGroups[s.paquete].count++;
        paqueteGroups[s.paquete].monto += s.monto_comprometido || 0;
      });

      const sponsorsByPaquete = Object.entries(paqueteGroups).map(([name, data]) => ({
        name,
        value: data.count,
        monto: data.monto,
      }));

      // Calculate post stats
      const now = new Date();
      const postsPublicados = posts.filter(p => p.estatus === "publicado").length;
      const postsPendientes = posts.filter(p => p.estatus !== "publicado").length;
      const postsVencidos = posts.filter(p => 
        p.estatus !== "publicado" && new Date(p.fecha_comprometida) < now
      ).length;

      // Group posts by month
      const monthGroups: { [key: string]: { pendiente: number; publicado: number } } = {};
      posts.forEach(p => {
        const month = new Date(p.fecha_comprometida).toLocaleDateString("es-MX", { month: "short", year: "2-digit" });
        if (!monthGroups[month]) {
          monthGroups[month] = { pendiente: 0, publicado: 0 };
        }
        if (p.estatus === "publicado") {
          monthGroups[month].publicado++;
        } else {
          monthGroups[month].pendiente++;
        }
      });

      const postsByMonth = Object.entries(monthGroups)
        .slice(-6)
        .map(([month, data]) => ({
          month,
          ...data,
        }));

      setStats({
        totalSponsors: sponsors.length,
        totalComprometido,
        totalCobrado,
        porcentajeCobrado: totalComprometido > 0 ? (totalCobrado / totalComprometido) * 100 : 0,
        totalPosts: posts.length,
        postsPublicados,
        postsPendientes,
        postsVencidos,
        entregablesTotales,
        entregablesCompletados,
        sponsorsByPaquete,
        postsByMonth,
      });
    } catch (error) {
      console.error("Error loading dashboard:", error);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (cents: number) => {
    return new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(cents / 100);
  };

  if (loading) {
    return <div className="text-center py-8 text-muted-foreground">Cargando dashboard...</div>;
  }

  if (!stats) {
    return <div className="text-center py-8 text-muted-foreground">Error al cargar datos</div>;
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Users className="h-4 w-4" />
              Total Sponsors
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.totalSponsors}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats.sponsorsByPaquete.length} tipos de paquete
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <DollarSign className="h-4 w-4" />
              Patrocinios
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">${formatCurrency(stats.totalCobrado)}</div>
            <div className="space-y-1 mt-2">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">de ${formatCurrency(stats.totalComprometido)}</span>
                <span className="font-medium">{stats.porcentajeCobrado.toFixed(0)}%</span>
              </div>
              <Progress value={stats.porcentajeCobrado} className="h-1.5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Posts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.postsPublicados}/{stats.totalPosts}</div>
            <div className="flex gap-2 mt-2">
              <Badge variant="secondary" className="text-xs">
                {stats.postsPendientes} pendientes
              </Badge>
              {stats.postsVencidos > 0 && (
                <Badge variant="destructive" className="text-xs">
                  {stats.postsVencidos} vencidos
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <CheckCircle className="h-4 w-4" />
              Entregables
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {stats.entregablesCompletados}/{stats.entregablesTotales}
            </div>
            <div className="space-y-1 mt-2">
              <Progress 
                value={stats.entregablesTotales > 0 
                  ? (stats.entregablesCompletados / stats.entregablesTotales) * 100 
                  : 0
                } 
                className="h-1.5" 
              />
              <p className="text-xs text-muted-foreground">
                {stats.entregablesTotales > 0 
                  ? ((stats.entregablesCompletados / stats.entregablesTotales) * 100).toFixed(0)
                  : 0
                }% completados
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sponsors por Paquete */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Sponsors por Paquete
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stats.sponsorsByPaquete.length > 0 ? (
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.sponsorsByPaquete}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, value }) => `${name}: ${value}`}
                      outerRadius={100}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {stats.sponsorsByPaquete.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      formatter={(value: number, name: string, props: any) => [
                        `${value} sponsors ($${formatCurrency(props.payload.monto)})`,
                        name
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                Sin datos de sponsors
              </div>
            )}
          </CardContent>
        </Card>

        {/* Posts por Mes */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Posts por Mes
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stats.postsByMonth.length > 0 ? (
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.postsByMonth}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="month" className="text-xs" />
                    <YAxis className="text-xs" />
                    <Tooltip />
                    <Bar dataKey="publicado" fill="hsl(var(--primary))" name="Publicados" stackId="a" />
                    <Bar dataKey="pendiente" fill="hsl(var(--muted-foreground))" name="Pendientes" stackId="a" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                Sin datos de posts
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Pendientes por Cobrar */}
      {stats.totalComprometido - stats.totalCobrado > 0 && (
        <Card className="border-warning/50 bg-warning/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-warning">
              <AlertCircle className="h-5 w-5" />
              Pendiente por Cobrar
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ${formatCurrency(stats.totalComprometido - stats.totalCobrado)}
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              Diferencia entre monto comprometido y cobrado
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

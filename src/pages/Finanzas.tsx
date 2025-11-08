import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { DollarSign, TrendingUp, TrendingDown, PieChart, Calendar } from "lucide-react";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart as RePieChart, Pie, Cell } from "recharts";
import { toast } from "sonner";

const COLORS = ['hsl(var(--primary))', 'hsl(var(--secondary))', 'hsl(var(--accent))', 'hsl(var(--muted))'];

const Finanzas = () => {
  const [ingresos, setIngresos] = useState<any[]>([]);
  const [gastos, setGastos] = useState<any[]>([]);
  const [presupuestos, setPresupuestos] = useState<any[]>([]);
  const [conciliaciones, setConciliaciones] = useState<any[]>([]);
  const [torneos, setTorneos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAccess();
    fetchData();
  }, []);

  const checkAccess = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast.error("Debes iniciar sesión");
      return;
    }

    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id);

    const hasAccess = roles?.some(r => r.role === "FINANZAS" || r.role === "ADMIN");
    if (!hasAccess) {
      toast.error("No tienes permisos para acceder a esta página");
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [ingresosData, gastosData, presupuestosData, conciliacionesData, torneosData] = await Promise.all([
        supabase.from("ingresos").select("*").order("fecha", { ascending: false }),
        supabase.from("gastos").select("*").order("fecha", { ascending: false }),
        supabase.from("presupuestos").select("*"),
        supabase.from("conciliaciones").select("*").order("fecha", { ascending: false }),
        supabase.from("torneos").select("id, nombre")
      ]);

      setIngresos(ingresosData.data || []);
      setGastos(gastosData.data || []);
      setPresupuestos(presupuestosData.data || []);
      setConciliaciones(conciliacionesData.data || []);
      setTorneos(torneosData.data || []);
    } catch (error) {
      toast.error("Error al cargar datos financieros");
    } finally {
      setLoading(false);
    }
  };

  const getTorneoNombre = (torneoId: string) => {
    return torneos.find(t => t.id === torneoId)?.nombre || "Torneo";
  };

  // Calcular totales
  const totalIngresos = ingresos.reduce((sum, i) => sum + i.monto, 0);
  const totalGastos = gastos.reduce((sum, g) => sum + g.monto, 0);
  const balance = totalIngresos - totalGastos;

  // Agrupar ingresos por tipo
  const ingresosPorTipo = ingresos.reduce((acc, ing) => {
    const tipo = ing.tipo || "Otro";
    acc[tipo] = (acc[tipo] || 0) + ing.monto;
    return acc;
  }, {} as Record<string, number>);

  const chartIngresosPorTipo = Object.entries(ingresosPorTipo).map(([tipo, monto]) => ({
    tipo,
    monto
  }));

  // Agrupar gastos por categoría
  const gastosPorCategoria = gastos.reduce((acc, gasto) => {
    const cat = gasto.categoria || "Otro";
    acc[cat] = (acc[cat] || 0) + gasto.monto;
    return acc;
  }, {} as Record<string, number>);

  const chartGastosPorCategoria = Object.entries(gastosPorCategoria).map(([categoria, monto]) => ({
    categoria,
    monto
  }));

  // Ingresos vs Gastos por mes
  const ingresosVsGastosPorMes = () => {
    const meses: Record<string, { mes: string, ingresos: number, gastos: number }> = {};
    
    ingresos.forEach(ing => {
      const mes = new Date(ing.fecha).toLocaleDateString('es-ES', { year: 'numeric', month: 'short' });
      if (!meses[mes]) meses[mes] = { mes, ingresos: 0, gastos: 0 };
      meses[mes].ingresos += ing.monto;
    });

    gastos.forEach(gasto => {
      const mes = new Date(gasto.fecha).toLocaleDateString('es-ES', { year: 'numeric', month: 'short' });
      if (!meses[mes]) meses[mes] = { mes, ingresos: 0, gastos: 0 };
      meses[mes].gastos += gasto.monto;
    });

    return Object.values(meses).sort((a, b) => {
      const dateA = new Date(a.mes);
      const dateB = new Date(b.mes);
      return dateA.getTime() - dateB.getTime();
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(amount);
  };

  if (loading) {
    return (
      <Layout>
        <div className="container py-8">
          <p className="text-center text-muted-foreground">Cargando datos financieros...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container py-8 space-y-8">
        <div>
          <h1 className="text-4xl font-bold mb-2">Panel Financiero</h1>
          <p className="text-muted-foreground">Gestión completa de ingresos, gastos y presupuestos</p>
        </div>

        {/* Resumen Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Ingresos Totales</CardTitle>
              <TrendingUp className="h-4 w-4 text-success" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-success">{formatCurrency(totalIngresos)}</div>
              <p className="text-xs text-muted-foreground">{ingresos.length} transacciones</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Gastos Totales</CardTitle>
              <TrendingDown className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">{formatCurrency(totalGastos)}</div>
              <p className="text-xs text-muted-foreground">{gastos.length} transacciones</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Balance</CardTitle>
              <DollarSign className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${balance >= 0 ? 'text-success' : 'text-destructive'}`}>
                {formatCurrency(balance)}
              </div>
              <p className="text-xs text-muted-foreground">
                {balance >= 0 ? 'Superávit' : 'Déficit'}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Gráficos */}
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Ingresos vs Gastos por Mes</CardTitle>
              <CardDescription>Comparación mensual de flujo de efectivo</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={ingresosVsGastosPorMes()}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="mes" />
                  <YAxis />
                  <Tooltip formatter={(value) => formatCurrency(value as number)} />
                  <Legend />
                  <Bar dataKey="ingresos" fill="hsl(var(--success))" name="Ingresos" />
                  <Bar dataKey="gastos" fill="hsl(var(--destructive))" name="Gastos" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Distribución de Gastos</CardTitle>
              <CardDescription>Por categoría</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <RePieChart>
                  <Pie
                    data={chartGastosPorCategoria}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ categoria, percent }) => `${categoria}: ${(percent * 100).toFixed(0)}%`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="monto"
                  >
                    {chartGastosPorCategoria.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => formatCurrency(value as number)} />
                </RePieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        {/* Tabs con tablas */}
        <Tabs defaultValue="ingresos" className="space-y-4">
          <TabsList>
            <TabsTrigger value="ingresos">Ingresos</TabsTrigger>
            <TabsTrigger value="gastos">Gastos</TabsTrigger>
            <TabsTrigger value="presupuestos">Presupuestos</TabsTrigger>
            <TabsTrigger value="conciliaciones">Conciliaciones</TabsTrigger>
          </TabsList>

          <TabsContent value="ingresos">
            <Card>
              <CardHeader>
                <CardTitle>Historial de Ingresos</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Origen</TableHead>
                      <TableHead>Referencia</TableHead>
                      <TableHead className="text-right">Monto</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ingresos.slice(0, 20).map((ingreso) => (
                      <TableRow key={ingreso.id}>
                        <TableCell>{new Date(ingreso.fecha).toLocaleDateString('es-ES')}</TableCell>
                        <TableCell><Badge variant="outline">{ingreso.tipo}</Badge></TableCell>
                        <TableCell>{ingreso.origen}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{ingreso.referencia || "N/A"}</TableCell>
                        <TableCell className="text-right font-medium text-success">{formatCurrency(ingreso.monto)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="gastos">
            <Card>
              <CardHeader>
                <CardTitle>Historial de Gastos</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Categoría</TableHead>
                      <TableHead>Proveedor</TableHead>
                      <TableHead>Torneo</TableHead>
                      <TableHead className="text-right">Monto</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {gastos.slice(0, 20).map((gasto) => (
                      <TableRow key={gasto.id}>
                        <TableCell>{new Date(gasto.fecha).toLocaleDateString('es-ES')}</TableCell>
                        <TableCell><Badge>{gasto.categoria}</Badge></TableCell>
                        <TableCell>{gasto.proveedor}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{getTorneoNombre(gasto.torneo_id)}</TableCell>
                        <TableCell className="text-right font-medium text-destructive">{formatCurrency(gasto.monto)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="presupuestos">
            <Card>
              <CardHeader>
                <CardTitle>Presupuestos por Rubro</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Rubro</TableHead>
                      <TableHead>Torneo</TableHead>
                      <TableHead className="text-right">Planeado</TableHead>
                      <TableHead className="text-right">Gastado</TableHead>
                      <TableHead className="text-right">Diferencia</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {presupuestos.map((presupuesto) => {
                      const gastado = gastos
                        .filter(g => g.torneo_id === presupuesto.torneo_id && g.categoria === presupuesto.rubro)
                        .reduce((sum, g) => sum + g.monto, 0);
                      const diferencia = presupuesto.monto_planeado - gastado;
                      
                      return (
                        <TableRow key={presupuesto.id}>
                          <TableCell className="font-medium">{presupuesto.rubro}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{getTorneoNombre(presupuesto.torneo_id)}</TableCell>
                          <TableCell className="text-right">{formatCurrency(presupuesto.monto_planeado)}</TableCell>
                          <TableCell className="text-right">{formatCurrency(gastado)}</TableCell>
                          <TableCell className={`text-right font-medium ${diferencia >= 0 ? 'text-success' : 'text-destructive'}`}>
                            {formatCurrency(diferencia)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="conciliaciones">
            <Card>
              <CardHeader>
                <CardTitle>Conciliaciones</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Torneo</TableHead>
                      <TableHead className="text-right">Ingresos</TableHead>
                      <TableHead className="text-right">Egresos</TableHead>
                      <TableHead className="text-right">Diferencia</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {conciliaciones.map((conc) => (
                      <TableRow key={conc.id}>
                        <TableCell>{new Date(conc.fecha).toLocaleDateString('es-ES')}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{getTorneoNombre(conc.torneo_id)}</TableCell>
                        <TableCell className="text-right text-success">{formatCurrency(conc.ingresos)}</TableCell>
                        <TableCell className="text-right text-destructive">{formatCurrency(conc.egresos)}</TableCell>
                        <TableCell className={`text-right font-medium ${conc.diferencia >= 0 ? 'text-success' : 'text-destructive'}`}>
                          {formatCurrency(conc.diferencia)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
};

export default Finanzas;

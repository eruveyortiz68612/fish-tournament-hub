import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, Download, BookOpen, Award, Trophy, Fish } from "lucide-react";
import { ESPECIES_JUNIOR } from "@/lib/torneoConfig";
import { SabaloCalculator } from "@/components/reglamento/SabaloCalculator";

const Reglamento = () => {
  const marlinPdfUrl = "/docs/reglamento-marlin-2026.pdf";
  const juniorDocUrl = "/docs/reglamento-junior-2026.pdf";
  const sabaloPdfUrl = "/docs/reglamento-sabalo-2026.pdf";

  const handleDownload = (url: string, filename: string) => {
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <Layout>
      <div className="container py-8">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-8">
            <div className="inline-flex p-4 bg-primary/10 rounded-full mb-4">
              <BookOpen className="h-12 w-12 text-primary" />
            </div>
            <h1 className="text-3xl font-bold">Reglamento del Torneo</h1>
            <p className="text-muted-foreground mt-2">
              Documentos oficiales y sistema de puntuación
            </p>
          </div>

          <Tabs defaultValue="sabalo" className="space-y-6">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="marlin">🎣 Marlín</TabsTrigger>
              <TabsTrigger value="junior">🧒 Junior</TabsTrigger>
              <TabsTrigger value="sabalo">🐟 Sábalo</TabsTrigger>
            </TabsList>


            {/* MARLIN TAB */}
            <TabsContent value="marlin" className="space-y-6">
              <Card>
                <CardHeader className="text-center border-b">
                  <CardTitle className="flex items-center justify-center gap-2">
                    <FileText className="h-5 w-5 text-primary" />
                    Reglamento Oficial Marlín 2026
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-6">
                  <div className="text-center space-y-6">
                    <p className="text-muted-foreground">
                      Descarga el reglamento completo del torneo de Marlín Azul 2026.
                    </p>
                    <Button size="lg" onClick={() => handleDownload(marlinPdfUrl, "Reglamento-Marlin-2026.pdf")} className="gap-2">
                      <Download className="h-5 w-5" />
                      Descargar Reglamento PDF
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Puntuación Marlin */}
              <div className="text-center mb-4">
                <h2 className="text-2xl font-bold mb-2">Puntuación Marlín 2026</h2>
                <p className="text-muted-foreground">Nueva mecánica: C&amp;R por puntos, categoría Marlín Azul por mayor peso (kg)</p>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Award className="h-5 w-5 mr-2 text-secondary" />
                      Liberación (C&amp;R)
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="flex justify-between items-center py-2 border-b">
                      <span>Marlín Azul</span>
                      <Badge variant="secondary">300 pts</Badge>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b">
                      <span>Pez Vela</span>
                      <Badge variant="secondary">100 pts</Badge>
                    </div>
                    <div className="flex justify-between items-center py-2">
                      <span>TAG (bonificación)</span>
                      <Badge>+10 pts</Badge>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Trophy className="h-5 w-5 mr-2 text-warning" />
                      Categoría Marlín Azul (Pesaje)
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <div className="flex justify-between items-center py-2 border-b">
                      <span>Talla mínima</span>
                      <Badge variant="outline">99 pulgadas</Badge>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b">
                      <span>Se gana por</span>
                      <Badge className="bg-warning text-warning-foreground">Mayor peso (kg)</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground pt-2">
                      Premia a los 3 primeros lugares por mayor peso presentado en báscula.
                      Un mismo equipo puede tomar más de un lugar.
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Pollas y premiación */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Trophy className="h-5 w-5 mr-2 text-primary" />
                    Pollas y premiación
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="grid gap-2">
                    <div className="flex items-start gap-2">
                      <Badge variant="outline" className="shrink-0">Mini / Media / Master / Mamastrosa</Badge>
                      <span>Mayor peso del Marlín Azul del equipo. Mamastrosa requiere estar inscrito en Mini + Media + Master.</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Badge variant="outline" className="shrink-0">Especies Varias</Badge>
                      <span>Mayor peso de Atún, Dorado o Wahoo (no acumulable, sin peso mínimo).</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Badge variant="outline" className="shrink-0">C&amp;R (Polla)</Badge>
                      <span>Ranking por suma de puntos de liberación (Marlín Azul + Pez Vela + TAGs).</span>
                    </div>
                  </div>
                  <div className="mt-3 p-3 bg-muted/50 rounded-md text-xs">
                    <p><strong>Reparto:</strong> 50% / 30% / 20% de la bolsa a repartir (90% del total).</p>
                    <p className="mt-1"><strong>Comisión de manejo:</strong> el comité retiene 10% de cada polla.</p>
                    <p className="mt-1"><strong>Polla desierta:</strong> se reintegra el 90% del total a los inscritos.</p>
                  </div>
                </CardContent>
              </Card>

              {/* Desempates */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Award className="h-5 w-5 mr-2 text-primary" />
                    Criterios de desempate
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div>
                    <p className="font-medium mb-1">Polla C&amp;R (puntos iguales)</p>
                    <ol className="list-decimal pl-5 text-muted-foreground space-y-0.5">
                      <li>1er Marlín Azul liberado</li>
                      <li>1er Pez Vela liberado</li>
                      <li>1er Marlín Azul con TAG</li>
                      <li>1er Pez Vela con TAG</li>
                    </ol>
                  </div>
                  <div className="pt-2">
                    <p className="font-medium mb-1">Pollas por peso (peso igual)</p>
                    <p className="text-muted-foreground">
                      Gana quien presentó primero el ejemplar en báscula.
                    </p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* JUNIOR TAB */}
            <TabsContent value="junior" className="space-y-6">
              <Card>
                <CardHeader className="text-center border-b">
                  <CardTitle className="flex items-center justify-center gap-2">
                    <FileText className="h-5 w-5 text-primary" />
                    Reglamento Oficial Junior
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-6">
                  <div className="text-center space-y-6">
                    <p className="text-muted-foreground">
                      Descarga el reglamento completo del torneo Masters Junior.
                    </p>
                    <Button size="lg" onClick={() => handleDownload(juniorDocUrl, "Reglamento-Junior-2026.pdf")} className="gap-2">
                      <Download className="h-5 w-5" />
                      Descargar Reglamento PDF
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Puntuación Junior */}
              <div className="text-center mb-4">
                <h2 className="text-2xl font-bold mb-2">Puntuación Junior</h2>
                <p className="text-muted-foreground">100% Catch & Release — Puntos fijos por especie</p>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Fish className="h-5 w-5 mr-2 text-primary" />
                    Tabla de Puntuación
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {ESPECIES_JUNIOR.map((e) => (
                    <div key={e.especie} className="flex justify-between items-center py-2 border-b last:border-b-0">
                      <span>{e.especie}</span>
                      <Badge variant="secondary">{e.puntos} pts</Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <div className="grid md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Modalidades</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">Muro</Badge>
                      <span>Pesca desde los muelles de la Marina</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">Lancha</Badge>
                      <span>Pesca abierta (río y/o mar)</span>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Requisitos</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm text-muted-foreground">
                    <p>• Edad: 6 a 16 años</p>
                    <p>• Acompañamiento de adulto obligatorio</p>
                    <p>• Horario: 07:00 a 13:00 hrs</p>
                    <p>• Equipo de pesca propio</p>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* SABALO TAB */}
            <TabsContent value="sabalo" className="space-y-6">
              <Card>
                <CardHeader className="text-center border-b">
                  <CardTitle className="flex items-center justify-center gap-2">
                    <FileText className="h-5 w-5 text-primary" />
                    Reglamento Oficial Sábalo — Rey de Plata 2026
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-6">
                  <div className="text-center space-y-6">
                    <p className="text-muted-foreground">
                      Descarga el reglamento completo del torneo Rey de Plata.
                    </p>
                    <Button size="lg" onClick={() => handleDownload(sabaloPdfUrl, "Reglamento-Sabalo-Rey-de-Plata-2026.pdf")} className="gap-2">
                      <Download className="h-5 w-5" />
                      Descargar Reglamento PDF
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Puntuación Sábalo */}
              <div className="text-center mb-4">
                <h2 className="text-2xl font-bold mb-2">Puntuación Sábalo</h2>
                <p className="text-muted-foreground">100% Catch & Release — Tabla oficial de puntos</p>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Fish className="h-5 w-5 mr-2 text-primary" />
                    Tabla de Puntuación
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex justify-between items-center py-2 border-b">
                    <span>Catch & Release (C&amp;R)</span>
                    <Badge variant="secondary">100 pts</Badge>
                  </div>
                  <div className="flex justify-between items-start gap-3 py-2 border-b">
                    <div>
                      <p className="font-medium">Hook & Measure (H&amp;M)</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        El sábalo se pasa a la lancha juez para ser medido; el peso se calcula
                        según la tabla oficial del paper <em>Fisheries Research</em> (ISSN 0165‑7836).
                      </p>
                    </div>
                    <Badge variant="outline" className="shrink-0">1 pto por kg</Badge>
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span>TAG (bonificación)</span>
                    <Badge>+20 pts</Badge>
                  </div>
                </CardContent>
              </Card>

              {/* Fórmula de cálculo del peso (H&M) */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Fish className="h-5 w-5 mr-2 text-primary" />
                    Fórmula de cálculo del peso (H&amp;M)
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <p className="text-muted-foreground">
                    El peso del sábalo (W) en kilogramos se calcula a partir del{" "}
                    <strong>largo (L)</strong> y el <strong>contorno (G)</strong>{" "}
                    en centímetros, según el modelo ALE de Ault &amp; Luo (2013),{" "}
                    <em>Fisheries Research</em> 139, Eq. 11:
                  </p>
                  <pre className="bg-muted/60 rounded-md p-3 text-xs md:text-sm overflow-x-auto font-mono leading-relaxed">
{`W(kg) = 2.828
      + 0.0000296 · G² · L
      + 0.006123  · G · L
      − 0.008284  · G²
      + 0.1845    · G
      − 0.1943    · L`}
                  </pre>
                  <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                    <li>Rangos válidos: <strong>L</strong> 25–235 cm, <strong>G</strong> 10–150 cm.</li>
                    <li>Puntos H&amp;M = <strong>1 pt por kg</strong>, con precisión al <strong>primer decimal</strong> (truncado: 12.37 kg → 12.3 pts).</li>
                    <li>Bonificaciones: <strong>+100 pts</strong> si se libera con éxito tras el pesaje, <strong>+20 pts</strong> por TAG.</li>
                  </ul>
                </CardContent>
              </Card>

              <SabaloCalculator />

              <div className="grid md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Categorías</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <div className="flex items-start gap-2">
                      <Badge variant="outline" className="shrink-0">Campeón</Badge>
                      <span>Catch &amp; Release Sábalo — 5 primeros lugares</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Badge variant="outline" className="shrink-0">Primer Sábalo</Badge>
                      <span>Primer captura y liberación de cada día</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Badge variant="outline" className="shrink-0">Polla</Badge>
                      <span>$4,000 — bolsa repartida 50% día 1 / 50% día 2. Si el día 1 queda desierto, su bolsa pasa al día 2. Si la polla queda desierta, se reintegra el 90% a los inscritos.</span>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Requisitos</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm text-muted-foreground">
                    <p>• Permiso de pesca vigente obligatorio</p>
                    <p>• Caña y carrete (1 pieza por pescador)</p>
                    <p>• Radio VHF en canal 71</p>
                    <p>• Playera oficial visible en video C&amp;R</p>
                    <p>• Zona: Río La Antigua a Río Actopan</p>
                  </CardContent>
                </Card>
              </div>

              <Card className="border-destructive/50">
                <CardContent className="pt-6">
                  <p className="text-sm text-center">
                    <strong className="text-destructive">Descalificación:</strong> conducta antideportiva, arponear/lesionar sábalos, salirse del área de pesca o permitir pescadores no inscritos a bordo.
                  </p>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <div className="pt-4 text-center">
            <p className="text-sm text-muted-foreground">
              Si tienes dudas sobre el reglamento, visita la sección de{" "}
              <a href="/ayuda" className="text-primary hover:underline">
                Ayuda
              </a>
            </p>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Reglamento;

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

              {/* Inscripción */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <BookOpen className="h-5 w-5 mr-2 text-primary" />
                    Inscripción
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm text-muted-foreground">
                  <p>• Al inscribirse, el concursante acepta las reglas oficiales y las disposiciones del juez.</p>
                  <p>• Número libre de pescadores y cañas por embarcación; la tripulación puede auxiliar en captura, taggeo, medición y liberación.</p>
                  <p>• Permiso de pesca vigente obligatorio para cada pescador.</p>
                  <p>• La Fundación Masters del Golfo se reserva el derecho de admisión.</p>
                </CardContent>
              </Card>

              {/* Puntuación Marlin */}
              <div className="text-center mb-4">
                <h2 className="text-2xl font-bold mb-2">Puntuación Marlín 2026</h2>
                <p className="text-muted-foreground">C&amp;R por puntos, categoría Marlín Azul por mayor peso (kg)</p>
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
                    <p className="text-xs text-muted-foreground pt-2">
                      Solo se toma en cuenta un TAG por ejemplar liberado.
                    </p>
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
                      Un mismo equipo/pescador puede tomar más de un lugar.
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Si no hay capturas en la categoría, los premios (no trofeos) se otorgan a los de
                      mayor puntaje en la Polla Catch &amp; Release. Si no hay ganadores, se rifan en la
                      ceremonia de premiación entre los equipos inscritos.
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
                      <span>Mayor peso del Marlín Azul. Para la Master Mamastrosa hay que estar inscrito en todas las pollas Marlín Azul.</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Badge variant="outline" className="shrink-0">Marlín C&amp;R</Badge>
                      <span>Gana el equipo inscrito en la polla que cumpla todos los requisitos y acumule la mayor puntuación de liberación.</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Badge variant="outline" className="shrink-0">Especies Varias</Badge>
                      <span>Mayor peso de Atún, Dorado o Wahoo. Sin peso mínimo y no acumulable entre ejemplares.</span>
                    </div>
                  </div>
                  <div className="mt-3 p-3 bg-muted/50 rounded-md text-xs space-y-1">
                    <p><strong>Reparto:</strong> del 90% acumulado — 1º 50%, 2º 30%, 3º 20%.</p>
                    <p><strong>Repayment:</strong> si no existe ganador en una polla, se reintegra a los participantes aplicando el 10% de gastos administrativos.</p>
                    <p><strong>Las pollas son opcionales</strong>, no se requieren para ganar los premios del torneo.</p>
                  </div>
                </CardContent>
              </Card>

              {/* Evidencia en video */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <FileText className="h-5 w-5 mr-2 text-primary" />
                    Evidencia en video
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <p className="text-muted-foreground">
                    Para validar puntos por captura, liberación o TAG es indispensable grabar y entregar
                    al juez el video donde se observe con claridad la secuencia completa:
                  </p>
                  <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                    <li>La especie.</li>
                    <li>El momento de contacto de un miembro de la embarcación con el líder.</li>
                    <li>La fecha y hora.</li>
                    <li>Si es liberación: el objeto/clave del día y, en su caso, el TAG colocado visible.</li>
                    <li>Si es captura: el objeto/clave del día, la aproximación y la subida a la embarcación.</li>
                  </ul>
                  <p className="text-xs text-muted-foreground pt-2">
                    Es necesario entregar copias de los videos de las especies reportadas. De no entregarse,
                    la captura no será válida para la tabla de posiciones. Cada participante es responsable
                    del equipo necesario para taggear.
                  </p>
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
                      <li>1er Marlín Azul liberado (hora de liberación en video)</li>
                      <li>1er Pez Vela liberado (hora de liberación en video)</li>
                      <li>1er Marlín Azul con TAG</li>
                      <li>1er Pez Vela con TAG</li>
                    </ol>
                  </div>
                  <div className="pt-2">
                    <p className="font-medium mb-1">Pollas Marlín Azul (peso igual)</p>
                    <p className="text-muted-foreground">
                      Gana quien presentó primero el Marlín Azul en báscula.
                    </p>
                  </div>
                  <div className="pt-2">
                    <p className="font-medium mb-1">Especies Varias (peso igual)</p>
                    <p className="text-muted-foreground">
                      Gana quien presentó primero el espécimen ante el juez en báscula.
                    </p>
                  </div>
                </CardContent>
              </Card>

              {/* Pesaje y registros */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Trophy className="h-5 w-5 mr-2 text-primary" />
                    Pesaje y registros
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm text-muted-foreground">
                  <p>
                    Báscula oficial única en el <strong>Centro Comercial y Marina El Dorado</strong>:
                  </p>
                  <ul className="list-disc pl-5 space-y-1">
                    <li>1er día de pesca: 12:00 a 21:00 hrs</li>
                    <li>2do día de pesca: 08:00 a 21:00 hrs</li>
                    <li>3er día de pesca: 08:00 a 18:00 hrs</li>
                  </ul>
                  <p>• La embarcación oficial lleva la captura a la báscula con un representante del equipo, permiso de pesca y tarjeta de registro. No se aceptan ejemplares de embarcaciones sin registro.</p>
                  <p>• Por cada pieza registrada se entrega comprobante firmado por el juez con pescador, peso, longitud, contorno, fecha, hora, lugar, espécimen y puntos.</p>
                  <p>• Línea con resistencia máxima de 130 libras. Las capturas deben presentarse sin mutilaciones ajenas al gancho o flying gaff.</p>
                </CardContent>
              </Card>

              {/* Protestas y comunicación */}
              <div className="grid md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Protestas</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm text-muted-foreground">
                    <p>• Se presentan por escrito al juez, de forma inmediata y con evidencia.</p>
                    <p>• Requieren depósito equivalente a la inscripción del torneo.</p>
                    <p>• Si procede, el depósito se devuelve íntegro; si no, no se devuelve.</p>
                    <p>• No hay reclamaciones válidas después de la ceremonia de premiación.</p>
                    <p>• Las decisiones del comité son inapelables.</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Comunicación y responsabilidades</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm text-muted-foreground">
                    <p>• Radio VHF en canal 71 obligatorio en todas las embarcaciones.</p>
                    <p>• Reportar al juez "pez en línea" y, al capturarlo, "pez abordo".</p>
                    <p>• El canal 71 se usa solo como canal de llamada; debe mantenerse libre.</p>
                    <p>• Masters del Golfo no se hace responsable de percances o accidentes durante el torneo.</p>
                  </CardContent>
                </Card>
              </div>

              {/* Horario del torneo */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Horario y programa</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm text-muted-foreground">
                  <p>Salida oficial a las 6:00 hrs del primer día de pesca; el torneo termina el tercer día a las 18:00 hrs, con premiación a las 19:00 hrs.</p>
                  <p>• <strong>Miércoles 16 de septiembre:</strong> 15:00 hrs entrega de kits, junta de capitanes, coctel de bienvenida y comida.</p>
                  <p>• <strong>Viernes 18 de septiembre:</strong> 1er día de pesca.</p>
                  <p>• <strong>Sábado 19 de septiembre:</strong> 2do día de pesca.</p>
                  <p>• <strong>Domingo 20 de septiembre:</strong> 3er día de pesca, premiación y rifas.</p>
                </CardContent>
              </Card>

              {/* Descalificaciones */}
              <Card className="border-destructive/50">
                <CardHeader>
                  <CardTitle className="text-base text-destructive">Descalificaciones</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm text-muted-foreground">
                  <p>• Conducta antideportiva o irrespetuosa hacia el comité, jueces o la comunidad de pescadores, antes, durante o después del torneo.</p>
                  <p>• Distraer al juez o permanecer sin autorización en la zona de pesaje.</p>
                  <p>• Hacer mal uso del radio (canal 71).</p>
                  <p>• Transportar los pescados por vía terrestre u otra que no sea la marítima.</p>
                  <p>• Cualquier acto de violencia contra comité, proveedores, patrocinadores, jueces, pescadores o público.</p>
                  <p className="pt-1">Toda situación no prevista será resuelta por el Juez Oficial y el Comité Organizador; sus resoluciones son definitivas.</p>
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

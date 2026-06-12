import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Calculator, AlertTriangle } from "lucide-react";
import {
  calcPesoSabaloKg,
  calcPuntosSabalo,
  formatPuntos,
  medidasSabaloFueraDeRango,
  KG_TO_LB,
  type TipoCapturaSabalo,
} from "@/lib/sabaloWeight";

export function SabaloCalculator() {
  const [largo, setLargo] = useState<string>("");
  const [contorno, setContorno] = useState<string>("");
  const [tipo, setTipo] = useState<TipoCapturaSabalo>("PESAJE");
  const [tag, setTag] = useState(false);
  const [liberado, setLiberado] = useState(false);

  const L = parseFloat(largo);
  const G = parseFloat(contorno);
  const hasMedidas = Number.isFinite(L) && Number.isFinite(G) && L > 0 && G > 0;

  const { pesoKg, pesoLb, puntos, fueraRango } = useMemo(() => {
    if (!hasMedidas) {
      // Liberación no requiere medidas para calcular puntos
      const p = tipo === "LIBERACION" ? calcPuntosSabalo("LIBERACION", 0, tag, false) : null;
      return { pesoKg: null, pesoLb: null, puntos: p, fueraRango: false };
    }
    const kg = calcPesoSabaloKg(L, G);
    return {
      pesoKg: kg,
      pesoLb: kg * KG_TO_LB,
      puntos: calcPuntosSabalo(tipo, kg, tag, tipo === "PESAJE" ? liberado : false),
      fueraRango: medidasSabaloFueraDeRango(L, G),
    };
  }, [L, G, hasMedidas, tipo, tag, liberado]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center">
          <Calculator className="h-5 w-5 mr-2 text-primary" />
          Calculadora de peso y puntos (Sábalo)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Estima el peso y los puntos de tu captura con la misma fórmula y reglas que usa el juez.
          Ingresa el largo y el contorno en centímetros.
        </p>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="calc-largo">Largo L (cm)</Label>
            <Input
              id="calc-largo"
              type="number"
              inputMode="decimal"
              step="0.1"
              min="0"
              placeholder="Ej. 150"
              value={largo}
              onChange={(e) => setLargo(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="calc-contorno">Contorno G (cm)</Label>
            <Input
              id="calc-contorno"
              type="number"
              inputMode="decimal"
              step="0.1"
              min="0"
              placeholder="Ej. 70"
              value={contorno}
              onChange={(e) => setContorno(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label>Tipo de captura</Label>
          <RadioGroup
            value={tipo}
            onValueChange={(v) => setTipo(v as TipoCapturaSabalo)}
            className="flex flex-wrap gap-4"
          >
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="PESAJE" id="calc-tipo-pesaje" />
              <Label htmlFor="calc-tipo-pesaje" className="font-normal cursor-pointer">
                Pesaje (H&amp;M)
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="LIBERACION" id="calc-tipo-liberacion" />
              <Label htmlFor="calc-tipo-liberacion" className="font-normal cursor-pointer">
                Liberación (C&amp;R) — 100 pts
              </Label>
            </div>
          </RadioGroup>
        </div>

        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <div className="flex items-center space-x-2">
            <Checkbox id="calc-tag" checked={tag} onCheckedChange={(c) => setTag(c === true)} />
            <Label htmlFor="calc-tag" className="font-normal cursor-pointer">
              TAG (+20 pts)
            </Label>
          </div>
          {tipo === "PESAJE" && (
            <div className="flex items-center space-x-2">
              <Checkbox
                id="calc-liberado"
                checked={liberado}
                onCheckedChange={(c) => setLiberado(c === true)}
              />
              <Label htmlFor="calc-liberado" className="font-normal cursor-pointer">
                Liberado tras pesaje (+100 pts)
              </Label>
            </div>
          )}
        </div>

        {hasMedidas && fueraRango && (
          <Alert className="border-warning/50 bg-warning/10">
            <AlertTriangle className="h-4 w-4 text-warning" />
            <AlertDescription className="text-sm">
              Medidas fuera del rango válido (L 25–235 cm, G 10–150 cm). El resultado es solo referencial.
            </AlertDescription>
          </Alert>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="rounded-lg border bg-muted/40 p-4">
            <p className="text-xs text-muted-foreground">Peso estimado</p>
            <p className="text-2xl font-bold">
              {pesoKg != null ? `${pesoKg.toFixed(2)} kg` : "—"}
            </p>
            <p className="text-xs text-muted-foreground">
              {pesoLb != null ? `${pesoLb.toFixed(2)} lb` : ""}
            </p>
          </div>
          <div className="rounded-lg border bg-muted/40 p-4">
            <p className="text-xs text-muted-foreground">Tipo</p>
            <p className="text-2xl font-bold">
              {tipo === "PESAJE" ? "H&M" : "C&R"}
            </p>
            <p className="text-xs text-muted-foreground">
              {tag ? "Con TAG" : "Sin TAG"}
              {tipo === "PESAJE" && liberado ? " · Liberado" : ""}
            </p>
          </div>
          <div className="rounded-lg border bg-primary/10 border-primary/30 p-4">
            <p className="text-xs text-muted-foreground">Puntos</p>
            <p className="text-2xl font-bold text-primary">
              {puntos != null ? `${formatPuntos(puntos, "SABALO")} pts` : "—"}
            </p>
            <p className="text-xs text-muted-foreground">
              {tipo === "PESAJE" ? "1 pt/kg (truncado a 1 decimal)" : "100 pts base"}
            </p>
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          Calculadora informativa. El resultado oficial lo determina el juez al validar la captura.
        </p>
      </CardContent>
    </Card>
  );
}

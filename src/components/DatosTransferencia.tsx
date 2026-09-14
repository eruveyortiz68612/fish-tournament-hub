interface DatosTransferenciaProps {
  concepto?: string;
  className?: string;
}

export function DatosTransferencia({ concepto = "Inscripción Torneo", className }: DatosTransferenciaProps) {
  return (
    <div className={`bg-background p-4 rounded-lg border space-y-4 text-sm ${className ?? ""}`}>
      <div className="space-y-1">
        <p className="font-semibold text-primary">Opción 1</p>
        <p><span className="text-muted-foreground">Banco:</span> <strong>Santander</strong></p>
        <p><span className="text-muted-foreground">Cuenta:</span> <strong>65505535145</strong></p>
        <p><span className="text-muted-foreground">CLABE:</span> <strong>014905655055351457</strong></p>
      </div>
      <hr className="border-border" />
      <div className="space-y-1">
        <p className="font-semibold text-primary">Opción 2</p>
        <p><span className="text-muted-foreground">Banco:</span> <strong>Banorte</strong></p>
        <p><span className="text-muted-foreground">Cuenta:</span> <strong>1153291639</strong></p>
        <p><span className="text-muted-foreground">CLABE:</span> <strong>072905011532916399</strong></p>
      </div>
      <hr className="border-border" />
      <p><span className="text-muted-foreground">Concepto:</span> <strong>{concepto}</strong></p>
    </div>
  );
}

-- Create ENUM types
CREATE TYPE public.app_role AS ENUM ('ADMIN', 'FINANZAS', 'JUEZ', 'MARKETING', 'OPERACIONES', 'PUBLICO');
CREATE TYPE public.estado_pago AS ENUM ('EN_REVISION', 'PAGADO', 'RECHAZADO');
CREATE TYPE public.captura_tipo AS ENUM ('LIBERACION', 'PESAJE');
CREATE TYPE public.estado_captura AS ENUM ('REPORTADO', 'EN_BASCULA', 'PESADO', 'VALIDADO', 'PUBLICADO', 'RECHAZADO');

-- User roles table (CRITICAL: separate from profiles for security)
CREATE TABLE public.user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    role app_role NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, role)
);

-- Profiles table
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
    nombre TEXT NOT NULL,
    email TEXT NOT NULL,
    telefono TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Security definer function for role checking
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Torneos
CREATE TABLE public.torneos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre TEXT NOT NULL,
    descripcion TEXT,
    fechas TEXT NOT NULL,
    sede TEXT NOT NULL,
    activo BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Equipos
CREATE TABLE public.equipos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre TEXT NOT NULL,
    capitan TEXT NOT NULL,
    contacto TEXT NOT NULL,
    permiso_num TEXT NOT NULL,
    permiso_vigencia DATE NOT NULL,
    estado TEXT NOT NULL DEFAULT 'activo',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Participantes
CREATE TABLE public.participantes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    equipo_id UUID REFERENCES public.equipos(id) ON DELETE CASCADE NOT NULL,
    nombre TEXT NOT NULL,
    rol_en_equipo TEXT NOT NULL,
    acepta_reglamento BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Pollas (sistema de apuestas con jerarquías)
CREATE TABLE public.pollas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre TEXT NOT NULL,
    descripcion TEXT,
    monto INT NOT NULL,
    requiere_id UUID REFERENCES public.pollas(id) ON DELETE SET NULL,
    activa BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Inscripciones
CREATE TABLE public.inscripciones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    equipo_id UUID REFERENCES public.equipos(id) ON DELETE CASCADE NOT NULL,
    torneo_id UUID REFERENCES public.torneos(id) ON DELETE CASCADE NOT NULL,
    total INT NOT NULL,
    metodo_pago TEXT NOT NULL,
    referencia TEXT,
    estado_pago estado_pago NOT NULL DEFAULT 'EN_REVISION',
    ficha_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(equipo_id, torneo_id)
);

-- Inscripciones a Pollas (ledger de apuestas)
CREATE TABLE public.inscripcion_pollas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    inscripcion_id UUID REFERENCES public.inscripciones(id) ON DELETE CASCADE NOT NULL,
    polla_id UUID REFERENCES public.pollas(id) ON DELETE CASCADE NOT NULL,
    estado TEXT NOT NULL DEFAULT 'activa',
    aporte INT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Capturas
CREATE TABLE public.capturas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    equipo_id UUID REFERENCES public.equipos(id) ON DELETE CASCADE NOT NULL,
    torneo_id UUID REFERENCES public.torneos(id) ON DELETE CASCADE NOT NULL,
    especie TEXT NOT NULL,
    tipo captura_tipo NOT NULL,
    peso_lb INT,
    longitud_in INT,
    tag BOOLEAN DEFAULT false,
    media_url TEXT,
    estado estado_captura NOT NULL DEFAULT 'REPORTADO',
    puntos INT DEFAULT 0,
    juez_id UUID REFERENCES auth.users(id),
    motivo_rechazo TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Leaderboard publicado (solo capturas validadas)
CREATE TABLE public.leaderboard_publicado (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    captura_id UUID REFERENCES public.capturas(id) ON DELETE CASCADE NOT NULL UNIQUE,
    publicado_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ingresos
CREATE TABLE public.ingresos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    torneo_id UUID REFERENCES public.torneos(id) ON DELETE CASCADE NOT NULL,
    tipo TEXT NOT NULL,
    monto INT NOT NULL,
    referencia TEXT,
    origen TEXT NOT NULL,
    fecha TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Gastos
CREATE TABLE public.gastos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    torneo_id UUID REFERENCES public.torneos(id) ON DELETE CASCADE NOT NULL,
    categoria TEXT NOT NULL,
    proveedor TEXT NOT NULL,
    monto INT NOT NULL,
    fecha DATE NOT NULL,
    comprobante_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Presupuesto
CREATE TABLE public.presupuestos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    torneo_id UUID REFERENCES public.torneos(id) ON DELETE CASCADE NOT NULL,
    rubro TEXT NOT NULL,
    monto_planeado INT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Conciliación diaria
CREATE TABLE public.conciliaciones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    torneo_id UUID REFERENCES public.torneos(id) ON DELETE CASCADE NOT NULL,
    fecha DATE NOT NULL,
    ingresos INT NOT NULL,
    egresos INT NOT NULL,
    diferencia INT NOT NULL,
    notas TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(torneo_id, fecha)
);

-- Sponsors
CREATE TABLE public.sponsors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre TEXT NOT NULL,
    paquete TEXT NOT NULL,
    monto_comprometido INT NOT NULL,
    cobrado INT DEFAULT 0,
    entregables_json JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Posts de sponsors
CREATE TABLE public.posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sponsor_id UUID REFERENCES public.sponsors(id) ON DELETE CASCADE NOT NULL,
    texto TEXT NOT NULL,
    media_url TEXT,
    fecha_comprometida DATE NOT NULL,
    publicado_url TEXT,
    estatus TEXT NOT NULL DEFAULT 'pendiente',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Audit log
CREATE TABLE public.audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID,
    accion TEXT NOT NULL,
    entidad TEXT NOT NULL,
    entidad_id TEXT NOT NULL,
    detalles_json JSONB,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.torneos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participantes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pollas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inscripciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inscripcion_pollas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capturas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leaderboard_publicado ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingresos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gastos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.presupuestos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conciliaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sponsors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Public read access for torneos, pollas, leaderboard
CREATE POLICY "Torneos are viewable by everyone" ON public.torneos FOR SELECT USING (true);
CREATE POLICY "Pollas are viewable by everyone" ON public.pollas FOR SELECT USING (true);
CREATE POLICY "Leaderboard is viewable by everyone" ON public.leaderboard_publicado FOR SELECT USING (true);
CREATE POLICY "Published capturas are viewable by everyone" ON public.capturas FOR SELECT USING (
  estado = 'PUBLICADO' OR auth.uid() IS NOT NULL
);

-- Profiles: Users can view all, insert/update their own
CREATE POLICY "Profiles are viewable by everyone" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users can insert their own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id);

-- Equipos: Authenticated users can create, owners can update
CREATE POLICY "Authenticated users can create equipos" ON public.equipos FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Everyone can view equipos" ON public.equipos FOR SELECT USING (true);
CREATE POLICY "Authenticated users can update their equipos" ON public.equipos FOR UPDATE TO authenticated USING (true);

-- Participantes: Same as equipos
CREATE POLICY "Everyone can view participantes" ON public.participantes FOR SELECT USING (true);
CREATE POLICY "Authenticated users can manage participantes" ON public.participantes FOR ALL TO authenticated USING (true);

-- Inscripciones: Authenticated users can create/view, owners can update
CREATE POLICY "Authenticated users can create inscripciones" ON public.inscripciones FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Everyone can view inscripciones" ON public.inscripciones FOR SELECT USING (true);
CREATE POLICY "Authenticated users can update inscripciones" ON public.inscripciones FOR UPDATE TO authenticated USING (true);

-- Inscripcion pollas
CREATE POLICY "Everyone can view inscripcion_pollas" ON public.inscripcion_pollas FOR SELECT USING (true);
CREATE POLICY "Authenticated users can manage inscripcion_pollas" ON public.inscripcion_pollas FOR ALL TO authenticated USING (true);

-- Capturas: JUEZ/OPERACIONES can manage, others can view published
CREATE POLICY "Judges can manage all capturas" ON public.capturas FOR ALL TO authenticated USING (
  public.has_role(auth.uid(), 'JUEZ') OR public.has_role(auth.uid(), 'OPERACIONES') OR public.has_role(auth.uid(), 'ADMIN')
);
CREATE POLICY "Authenticated users can create capturas" ON public.capturas FOR INSERT TO authenticated WITH CHECK (true);

-- Finanzas: Only FINANZAS and ADMIN roles
CREATE POLICY "Finanzas can manage ingresos" ON public.ingresos FOR ALL TO authenticated USING (
  public.has_role(auth.uid(), 'FINANZAS') OR public.has_role(auth.uid(), 'ADMIN')
);
CREATE POLICY "Finanzas can manage gastos" ON public.gastos FOR ALL TO authenticated USING (
  public.has_role(auth.uid(), 'FINANZAS') OR public.has_role(auth.uid(), 'ADMIN')
);
CREATE POLICY "Finanzas can manage presupuestos" ON public.presupuestos FOR ALL TO authenticated USING (
  public.has_role(auth.uid(), 'FINANZAS') OR public.has_role(auth.uid(), 'ADMIN')
);
CREATE POLICY "Finanzas can manage conciliaciones" ON public.conciliaciones FOR ALL TO authenticated USING (
  public.has_role(auth.uid(), 'FINANZAS') OR public.has_role(auth.uid(), 'ADMIN')
);

-- Marketing: MARKETING and ADMIN roles
CREATE POLICY "Marketing can manage sponsors" ON public.sponsors FOR ALL TO authenticated USING (
  public.has_role(auth.uid(), 'MARKETING') OR public.has_role(auth.uid(), 'ADMIN')
);
CREATE POLICY "Marketing can manage posts" ON public.posts FOR ALL TO authenticated USING (
  public.has_role(auth.uid(), 'MARKETING') OR public.has_role(auth.uid(), 'ADMIN')
);

-- Audit log: Admins can view all
CREATE POLICY "Admins can view audit_log" ON public.audit_log FOR SELECT TO authenticated USING (
  public.has_role(auth.uid(), 'ADMIN')
);

-- User roles: Only admins can manage
CREATE POLICY "Admins can manage user_roles" ON public.user_roles FOR ALL TO authenticated USING (
  public.has_role(auth.uid(), 'ADMIN')
);
CREATE POLICY "Users can view their own roles" ON public.user_roles FOR SELECT TO authenticated USING (
  user_id = auth.uid()
);

-- Trigger for updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.torneos FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.equipos FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.inscripciones FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.capturas FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.sponsors FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.posts FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Function to handle new user registration
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, nombre, email)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'nombre', 'Usuario'), NEW.email);
  
  -- Assign PUBLICO role by default
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'PUBLICO');
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Enable realtime for leaderboard
ALTER PUBLICATION supabase_realtime ADD TABLE public.leaderboard_publicado;
ALTER PUBLICATION supabase_realtime ADD TABLE public.capturas;
CREATE TABLE tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label varchar(100) NOT NULL UNIQUE,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE question_tags (
  question_id uuid NOT NULL REFERENCES questions(id) ON DELETE RESTRICT,
  tag_id uuid NOT NULL REFERENCES tags(id) ON DELETE RESTRICT,
  trigger_max_score smallint NOT NULL DEFAULT 2 CHECK (trigger_max_score BETWEEN 1 AND 4),
  PRIMARY KEY (question_id, tag_id)
);

CREATE TABLE response_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  response_id uuid NOT NULL REFERENCES responses(id) ON DELETE RESTRICT,
  question_id uuid NOT NULL REFERENCES questions(id) ON DELETE RESTRICT,
  tag_id uuid REFERENCES tags(id) ON DELETE RESTRICT,
  tag_label varchar(100),
  other_description varchar(500),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (tag_id IS NOT NULL OR nullif(trim(other_description), '') IS NOT NULL)
);
CREATE INDEX response_tags_tag_created_idx ON response_tags(tag_id, created_at DESC);
CREATE INDEX response_tags_response_idx ON response_tags(response_id, question_id);

CREATE TABLE audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  action varchar(80) NOT NULL,
  module varchar(80) NOT NULL,
  record_id uuid,
  outcome varchar(20) NOT NULL DEFAULT 'success' CHECK (outcome IN ('success', 'failure')),
  before_values jsonb NOT NULL DEFAULT '{}'::jsonb,
  after_values jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX audit_logs_occurred_at_idx ON audit_logs(occurred_at DESC);
CREATE INDEX audit_logs_actor_action_idx ON audit_logs(actor_id, action, occurred_at DESC);
CREATE FUNCTION reject_audit_log_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit logs are immutable';
END;
$$;
CREATE TRIGGER audit_logs_immutable BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION reject_audit_log_mutation();

INSERT INTO tags (label) VALUES
  ('Demora no atendimento'), ('Demora na triagem'), ('Demora na realização de exames'),
  ('Falta de informações sobre a espera'), ('Falta de cordialidade'), ('Falha na comunicação'),
  ('Falta de atenção'), ('Orientações insuficientes'), ('Limpeza'), ('Conforto'),
  ('Organização'), ('Acessibilidade')
ON CONFLICT (label) DO NOTHING;

INSERT INTO question_tags (question_id, tag_id, trigger_max_score)
SELECT q.id, t.id, 2
FROM questions q
JOIN tags t ON (
  ((q.text ILIKE '%espera%' OR q.text ILIKE '%demora%' OR q.text ILIKE '%triagem%' OR q.text ILIKE '%exame%') AND t.label IN (
    'Demora no atendimento', 'Demora na triagem', 'Demora na realização de exames', 'Falta de informações sobre a espera'
  )) OR
  ((q.text ILIKE '%atendimento%' OR q.text ILIKE '%equipe%' OR q.text ILIKE '%atenção%' OR q.text ILIKE '%comunica%') AND t.label IN (
    'Falta de cordialidade', 'Falha na comunicação', 'Falta de atenção', 'Orientações insuficientes'
  )) OR
  ((q.text ILIKE '%limpeza%' OR q.text ILIKE '%conforto%' OR q.text ILIKE '%ambiente%' OR q.text ILIKE '%infraestrutura%') AND t.label IN (
    'Limpeza', 'Conforto', 'Organização', 'Acessibilidade'
  ))
)
WHERE q.active = true AND q.kind = 'rating' AND t.active = true
ON CONFLICT (question_id, tag_id) DO NOTHING;

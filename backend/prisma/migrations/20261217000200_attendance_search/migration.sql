BEGIN;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE FUNCTION dh_fold(text) RETURNS text LANGUAGE sql STABLE AS $$
  SELECT btrim(regexp_replace(lower(unaccent(normalize(coalesce($1,''), NFC))), '[[:space:]]+', ' ', 'g'))
$$;

-- Single source for historical backfill and future writes.
CREATE FUNCTION dh_document(a "Attendance")
RETURNS TABLE (id text, owner_id text, company text, description text, treatment text, notes text, doc text, ticket text)
LANGUAGE sql STABLE AS $$
  SELECT a.id, a."userId",
    CASE WHEN dh_fold(a."companyName") IN ('-', 'razao social indisponivel') THEN '' ELSE dh_fold(a."companyName") END,
    dh_fold(a.descricao), dh_fold(a.tratativa), dh_fold(a.notes),
    upper(regexp_replace(coalesce(a.cnpj,''),'[^a-zA-Z0-9]','','g')),
    lower(btrim(regexp_replace(btrim(coalesce(a.ticket,'')), '^#', '')))
$$;

LOCK TABLE "Attendance" IN SHARE ROW EXCLUSIVE MODE;
CREATE TABLE dh_search AS SELECT d.* FROM "Attendance" a CROSS JOIN LATERAL dh_document(a) d;
ALTER TABLE dh_search ADD PRIMARY KEY (id), ADD FOREIGN KEY (id) REFERENCES "Attendance"(id) ON DELETE CASCADE ON UPDATE CASCADE;
CREATE FUNCTION dh_sync() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO dh_search SELECT * FROM dh_document(NEW)
  ON CONFLICT (id) DO UPDATE SET
    owner_id=excluded.owner_id, company=excluded.company, description=excluded.description,
    treatment=excluded.treatment, notes=excluded.notes, doc=excluded.doc, ticket=excluded.ticket;
  RETURN NEW;
END $$;
CREATE TRIGGER dh_sync_search AFTER INSERT OR UPDATE OF "userId","companyName",descricao,tratativa,notes,cnpj,ticket
ON "Attendance" FOR EACH ROW EXECUTE FUNCTION dh_sync();

CREATE INDEX dh_doc ON dh_search(owner_id, doc) WHERE length(doc) <= 64;
CREATE INDEX dh_ticket ON dh_search(owner_id, ticket) WHERE length(ticket) <= 128;
CREATE INDEX dh_treatment ON dh_search USING gin(treatment gin_trgm_ops);
CREATE INDEX dh_description ON dh_search USING gin(description gin_trgm_ops);
CREATE INDEX dh_company ON dh_search USING gin(company gin_trgm_ops);
CREATE INDEX dh_opened ON "Attendance" ("userId","openedAt",id);
COMMIT;

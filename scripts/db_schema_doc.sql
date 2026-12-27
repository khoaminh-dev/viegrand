-- Đọc cấu trúc (không đọc dữ liệu) để tạo docs/DATABASE_COT.md. Chạy bằng scripts/make_db_doc.py.
select jsonb_build_object(
 'tables', (select jsonb_agg(jsonb_build_object(
    'name', c.relname, 'view', c.relkind='v', 'rls', c.relrowsecurity, 'options', c.reloptions,
    'columns', (select jsonb_agg(jsonb_build_object('name', a.attname, 'type', format_type(a.atttypid,a.atttypmod),
        'notnull', a.attnotnull, 'gen', a.attgenerated<>'', 'identity', a.attidentity<>'',
        'def', pg_get_expr(d.adbin,d.adrelid)) order by a.attnum)
      from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum
      where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped),
    'constraints', (select jsonb_agg(jsonb_build_object('type', k.contype, 'def', pg_get_constraintdef(k.oid)) order by k.contype desc, k.conname)
      from pg_constraint k where k.conrelid=c.oid and k.contype in ('p','u','f','c')),
    'policies', (select jsonb_agg(jsonb_build_object('name', p.policyname, 'cmd', p.cmd, 'using', p.qual, 'check', p.with_check) order by p.cmd, p.policyname)
      from pg_policies p where p.schemaname='public' and p.tablename=c.relname),
    'triggers', (select jsonb_agg(jsonb_build_object('name', t.tgname, 'func', f.proname) order by t.tgname)
      from pg_trigger t join pg_proc f on f.oid=t.tgfoid where t.tgrelid=c.oid and not t.tgisinternal),
    'indexes', (select jsonb_agg(i.indexdef order by i.indexname) from pg_indexes i where i.schemaname='public' and i.tablename=c.relname
      and not exists (select 1 from pg_constraint k where k.conname=i.indexname and k.conrelid=c.oid))
   ) order by c.relname) from pg_class c where c.relnamespace='public'::regnamespace and c.relkind in ('r','v'))
) as schema;

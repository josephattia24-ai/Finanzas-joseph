-- Conversaciones y memoria del asistente IA: cada usuario solo ve y modifica las suyas.
drop policy if exists docs_read on public.docs;
create policy docs_read on public.docs for select to authenticated using (
  case when col in ('aiconv','aimem') then data->>'owner' = auth.uid()::text and public.my_role() in ('admin','secretaria','consulta')
  else public.my_role() = 'admin' or (public.my_role() in ('secretaria','consulta') and col not in ('commissions','clientSensitive','imports')) end
);
drop policy if exists docs_insert on public.docs;
create policy docs_insert on public.docs for insert to authenticated with check (
  case when col in ('aiconv','aimem') then data->>'owner' = auth.uid()::text and public.my_role() = 'admin'
  else public.my_role() = 'admin' or (public.my_role() = 'secretaria' and col in ('clients','payments','documents','tasks','activity','audit')) end
);
drop policy if exists docs_update on public.docs;
create policy docs_update on public.docs for update to authenticated using (
  case when col in ('aiconv','aimem') then data->>'owner' = auth.uid()::text
  else public.my_role() = 'admin' or (public.my_role() = 'secretaria' and col in ('clients','payments','documents','tasks','activity','audit')) end
) with check (
  case when col in ('aiconv','aimem') then data->>'owner' = auth.uid()::text and public.my_role() = 'admin'
  else public.my_role() = 'admin' or (public.my_role() = 'secretaria' and col in ('clients','payments','documents','tasks','activity','audit')) end
);
drop policy if exists docs_delete on public.docs;
create policy docs_delete on public.docs for delete to authenticated using (
  case when col in ('aiconv','aimem') then data->>'owner' = auth.uid()::text
  else public.my_role() = 'admin' or (public.my_role() = 'secretaria' and col in ('tasks','activity')) end
);
select 'ok' as listo;

create extension if not exists postgis with schema extensions;
set search_path=public,extensions;
create table public.parking_spots(
 osm_type text check(osm_type in ('node','way','relation')), osm_id bigint, side text default '',
 position geography(point,4326) not null, tags jsonb not null, updated_at timestamptz not null,
 primary key(osm_type,osm_id,side));
create index parking_geo on public.parking_spots using gist(position);
alter table public.parking_spots enable row level security;
revoke all on public.parking_spots from anon,authenticated;
grant select on public.parking_spots to anon,authenticated;
create policy read_parking on public.parking_spots for select to anon,authenticated using(true);
create function public.nearby(lat double precision,lng double precision,radius integer default 300)
returns setof public.parking_spots language sql stable security invoker set search_path=public,extensions as $$
select s.* from public.parking_spots s where lat between 42.58 and 42.79 and lng between 23.19 and 23.5
and radius between 1 and 1000 and st_dwithin(position,st_setsrid(st_makepoint(lng,lat),4326)::geography,radius)
order by position <-> st_setsrid(st_makepoint(lng,lat),4326)::geography limit 500
$$;
revoke all on function public.nearby from public;
grant execute on function public.nearby to anon,authenticated;
create table public.private_maps(
 user_id uuid primary key default auth.uid() references auth.users on delete cascade,
 revision int not null default 1 check(revision>0),
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=2000000));
alter table public.private_maps enable row level security;
revoke all on public.private_maps from public,anon,authenticated;
grant select,insert,update,delete on public.private_maps to authenticated;
create policy own_map on public.private_maps to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('parking','parking',false,1048576,array['image/jpeg']);
create policy own_photos on storage.objects to authenticated
 using(bucket_id='parking' and split_part(name,'/',1)=(select auth.uid())::text)
 with check(bucket_id='parking' and split_part(name,'/',1)=(select auth.uid())::text and right(name,4)='.jpg');

import { it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";
it("PostGIS, anonymous denial and two isolated accounts with storage", async () => {
  const db = new PGlite({ extensions: { postgis } });
  let a = "00000000-0000-4000-8000-000000000001",
    b = a.slice(0, -1) + "2";
  await db.exec(`create role anon;create role authenticated;create schema auth;create schema storage;create schema extensions;
create table auth.users(id uuid primary key);insert into auth.users values('${a}'),('${b}');
create function auth.uid() returns uuid language sql stable as $$select current_setting('app.uid')::uuid$$;
create table storage.buckets(id text,name text,public bool,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text);alter table storage.objects enable row level security;
grant usage on schema auth,storage,extensions to authenticated,anon;grant all on storage.objects to authenticated;`);
  await db.exec(
    readFileSync("supabase/migrations/202612110001_init.sql", "utf8"),
  );
  await db.exec(
    `insert into parking_spots values('way',1,'','POINT(23.32 42.69)','{}',now());set role anon`,
  );
  expect(
    (await db.query("select * from nearby(42.69,23.32,300)")).rows.length,
  ).toBe(1);
  await expect(db.query("select * from private_maps")).rejects.toThrow();
  await db.exec(
    `set role authenticated;set app.uid='${a}';insert into private_maps(payload) values('{}');insert into storage.objects values('parking','${a}/1.jpg');set app.uid='${b}'`,
  );
  for (let table of ["private_maps", "storage.objects"]) {
    expect((await db.query("select * from " + table)).rows).toEqual([]);
    expect((await db.query("delete from " + table)).affectedRows).toBe(0);
  }
  await expect(
    db.exec(`insert into private_maps(user_id,payload) values('${a}','{}')`),
  ).rejects.toThrow(/row-level/);
  await expect(
    db.exec(`insert into storage.objects values('parking','${a}/2.jpg')`),
  ).rejects.toThrow(/row-level/);
  await db.exec("insert into private_maps(payload) values('{}')");
  await expect(
    db.exec(`update private_maps set user_id='${a}'`),
  ).rejects.toThrow(/row-level/);
  await db.close();
}, 30000);

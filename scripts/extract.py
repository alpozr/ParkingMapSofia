import osmium,json,sys
members=set();rels=[];bounds={}
for r in osmium.FileProcessor(sys.argv[1],osmium.osm.RELATION):
 if r.tags.get("amenity")=="parking":
  ids=[m.ref for m in r.members if m.type=="w" and m.role!="inner"]
  members.update(ids);rels.append((r.id,dict(r.tags),str(r.timestamp)[:10],ids))
spots=[];poi=[];roads=[];seen=set()
for o in osmium.FileProcessor(sys.argv[1]).with_locations():
 if o.is_relation() or (not len(o.tags) and not (o.is_way() and o.id in members)):continue
 t=dict(o.tags)
 if o.is_way():
  pts=[[round(n.lat,6),round(n.lon,6)] for n in o.nodes if n.location.valid()]
  if not pts:continue
  if o.id in members:bounds[o.id]=pts
  a,b=zip(*pts);x,y=round((max(a)+min(a))/2,6),round((max(b)+min(b))/2,6)
 else:x,y=o.location.lat,o.location.lon
 if not(42.58<x<42.79 and 23.19<y<23.5):continue
 if t.get('amenity')=='parking' or any(k.startswith(('parking:lane','parking:left','parking:right','parking:both')) for k in t):
  spots.append(dict(type='way' if o.is_way() else 'node',id=o.id,lat=x,lon=y,tags={k:v for k,v in t.items() if k.startswith(('parking','fee','access','capacity','maxstay','opening_hours','motor','restriction','disabled','condition')) or k in ['name','amenity','highway','vehicle','emergency','wheelchair','operator','bus','hgv','taxi','barrier','fire_hydrant','crossing','description','public_transport','reserved','parking_space','permit','disabled','tourist_bus']},timestamp=str(o.timestamp)[:10]))
 name=t.get('name','')
 if name and ('place'in t or 'shop'in t or 'amenity'in t or 'highway'in t or 'office'in t):
  kind=t.get('amenity',t.get('shop',t.get('place','street')))
  key=(name,kind) if 'highway'in t else (name,x,y)
  if key not in seen:
   seen.add(key);poi.append([name,x,y,kind,t.get('name:en',t.get('brand',''))])
 if o.is_way():
  h=t.get('highway')
  k=4 if t.get('leisure') in ('park','garden') or t.get('landuse') in ('grass','forest','meadow') or t.get('natural')=='wood' else 5 if 'waterway'in t or t.get('natural')=='water' else 3 if h in ('primary','trunk','motorway','secondary') else 2 if h in ('tertiary','residential','unclassified','living_street','pedestrian') else 1 if h in ('service','footway','path') else 0
  if k and (k!=1 or (42.66<x<42.73 and 23.28<y<23.37)):
   line=[k,name if k in (2,3,4) else '',[round((p-z)*100000) for pt in pts for p,z in zip(pt,[42.7,23.3])]]
   if k in (2,3):line.append(o.id)
   roads.append(line)
for rid,t,date,ids in rels:
 pts=[p for i in ids for p in bounds.get(i,[])]
 if pts:
  a,b=zip(*pts);x,y=round((max(a)+min(a))/2,6),round((max(b)+min(b))/2,6)
  if 42.58<x<42.79 and 23.19<y<23.5:
   spots.append(dict(type='relation',id=rid,lat=x,lon=y,tags=t,timestamp=date))
for key,data in [('spots',spots),('poi',poi),('roads',roads)]:
 print(key,len(data));json.dump(data,open('public/'+key+'.json','w'),ensure_ascii=False,separators=(',',':'))

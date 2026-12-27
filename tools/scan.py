import osmium as o,pickle
ways=[]
for w in o.FileProcessor('/tmp/kr.pbf').with_locations('flex_mem').with_filter(o.filter.EntityFilter(o.osm.WAY)):
 if not w.nodes or not w.nodes[0].location.valid():continue
 n=w.nodes[0]
 if 126.91<n.lon<127.13 and 37.20<n.lat<37.36:
  t=dict(w.tags)
  if any(i in t.get('name','') for i in ['한봄','수원전산','수원여자대학교']):print(t.get('name'),n.lon,n.lat,w.id,flush=True)
  ways.append((w.id,t,[(n.lon,n.lat) for n in w.nodes if n.location.valid()]))
pickle.dump(ways,open('/tmp/w','wb'))

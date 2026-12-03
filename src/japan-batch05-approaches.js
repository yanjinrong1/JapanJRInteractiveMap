const coordinateKey = point => point.slice(0, 2).join(',');
// Apply surveyed local curves after service routing and before lane rendering.
// Exact splice endpoints identify the source section and keep branch nodes
// intact. Edits from adjoining stations may meet at an endpoint.
export function batch05ApproachRoutes(routes,approachEdits) {
 if (!Array.isArray(approachEdits) || !approachEdits.length) return routes;
 const editsByRoute = new Map();
 for (const {route, start, end, interior} of approachEdits) {
  const key = route.join(':');
  if (!editsByRoute.has(key)) editsByRoute.set(key, []);
  editsByRoute.get(key).push({start:coordinateKey(start),end:coordinateKey(end),interior});
 }

 return routes.map(route => {
  const [line, begin, end, points] = route;
  const edits = editsByRoute.get([line,begin,end].join(':'));
  if (!edits) return route;
  const vertices = new Map();
  for (const [index,point] of points.entries()) {
   const key = coordinateKey(point);
   if (!vertices.has(key)) vertices.set(key,index);
  }
  const windows = edits.flatMap(edit => {
   const first = vertices.get(edit.start), last = vertices.get(edit.end);
   return first === undefined || last === undefined || first >= last ? [] : [{...edit,first,last}];
  }).sort((a,b)=>a.first-b.first);
  if (!windows.length) return route;
  const revised = [];
  let next = 0;
  for (const {first,last,interior} of windows) {
   if (first < next) continue;
   revised.push(...points.slice(next,first+1),...interior);
   next = last;
  }
  revised.push(...points.slice(next));
  return [line,begin,end,revised];
 });
}

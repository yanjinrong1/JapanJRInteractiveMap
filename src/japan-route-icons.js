import sources from './japan-route-icon-data.json' with {type:'json'};

const icons=new Map();

for(const [operator,module,path,names] of sources){
 const local=path.startsWith('/');
 const fileUrl=local?'https://www.kotsu.city.sendai.jp/subway/station/':
  'https://commons.wikimedia.org/wiki/File:'+path.split('/').at(-1);
 const moduleUrl='https://en.wikipedia.org/wiki/Module:Adjacent_stations/'+encodeURIComponent(module.replaceAll(' ','_'));
 const iconUrl=local?path:'https://upload.wikimedia.org/wikipedia/commons/'+path;
 const routes=icons.get(operator)??new Map();
 for(const name of names)routes.set(name,{iconUrl,iconSource:fileUrl,iconModule:moduleUrl});
 icons.set(operator,routes);
}

export function routeIcon(operator,name){
 return icons.get(operator)?.get(name);
}

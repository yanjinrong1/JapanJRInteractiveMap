import {readFile} from 'node:fs/promises';
import {prepareJapanDisplay, stationPlatformGroups} from '../src/japan-display.js';

const fileName = 'japan/platforms.json';
const data = new URL('../public-japan/japan/', import.meta.url);

async function platformIndex() {
  const [network, geometry] = await Promise.all(
    ['network.json', 'geometry.json'].map(async name =>
      JSON.parse(await readFile(new URL(name, data), 'utf8'))
    )
  );
  const display = prepareJapanDisplay(network, geometry);
  const stations = network.stations.map((_, id) =>
    stationPlatformGroups(display, network, id).map(({point, lines, stops}) => {
      const entry = [point, [...lines]];
      if (stops.size) entry.push([...stops].map(([key, stopLines]) => [key, [...stopLines]]));
      return entry;
    })
  );
  return JSON.stringify({version: 1, stations});
}

export function japanPlatformIndex() {
  return {
    name: 'japan-platform-index',
    configureServer(server) {
      server.middlewares.use('/' + fileName, async (_request, response, next) => {
        try {
          const index = await platformIndex();
          response.setHeader('Content-Type', 'application/json; charset=utf-8');
          response.end(index);
        } catch (error) {
          next(error);
        }
      });
    },
    async generateBundle() {
      this.emitFile({type: 'asset', fileName, source: await platformIndex()});
    }
  };
}

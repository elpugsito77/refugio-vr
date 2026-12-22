// Vuelve a bajar la lista de canciones de cada playlist y la guarda en canciones.json.
// El navegador no puede pedirle esa lista a Spotify directamente, por eso se guarda aquí.
// Uso:  node actualizar-canciones.mjs
import { writeFileSync } from 'node:fs';
import { PLAYLISTS } from './js/spotify.js';

const todo = {};
for (const p of PLAYLISTS) {
  const [, tipo, id] = p.uri.split(':');
  const html = await (await fetch(`https://open.spotify.com/embed/${tipo}/${id}`)).text();
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s);
  const lista = m && JSON.parse(m[1]).props.pageProps.state?.data?.entity?.trackList;
  if (!lista?.length) throw new Error('Spotify no dio las canciones de ' + p.nombre);
  // [uri, título, artista]
  todo[p.uri] = lista.filter(c => c.isPlayable && c.uri.startsWith('spotify:track:'))
    .map(c => [c.uri, c.title, c.subtitle.replace(/\u00a0/g, ' ')]);
  console.log(p.nombre, todo[p.uri].length);
}
writeFileSync(new URL('./canciones.json', import.meta.url), JSON.stringify(todo).replace(/\],\[/g, '],\n['));

const paths={
 crest:'M12 2 5 18l7-5 7 5-7-16ZM2 9l3 13 7-5 7 5 3-13M12 2v11',
 pause:'M8 5v14m8-14v14',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2m0 3h.01',
 flag:'M5 22V3m0 1c4-4 9 4 15 0v10c-6 4-11-4-15 0',
 sound:'M4 9h4l5-5v16l-5-5H4ZM16 9q3 3 0 6m3-9q6 6 0 12',
 mute:'M4 9h4l5-5v16l-5-5H4ZM17 10l5 5m-5 0 5-5',
 home:'M2 11 12 3l10 8m-3-2v12h-5v-6h-4v6H5V9',
 book:'M12 6Q6 2 2 5v14q4-3 10 1 6-4 10-1V5q-4-3-10 1v14',
 swords:'M3 3l4 1 12 12-3 3L4 7ZM3 21l5-5m8-8 4-4 1-1-1 4-2 2m-3 11 5-5M4 15l5 5m7-4 5 5',
 shield:'M12 2 3 6q0 12 9 16 9-4 9-16ZM12 4v15',
 wing:'M3 18 5 8l17-5-4 6-9 2m9-2-3 5-7 1m7-1-4 5-8 2',
 lock:'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 1v6m0 10v6M1 12h6m10 0h6',
 sun:'M7 12a5 5 0 1 0 10 0 5 5 0 0 0-10 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
 moon:'M19 17C8 19 7 8 12 3a9 9 0 1 0 7 14Z',
 coins:'M2 8c0-4 14-4 14 0S2 12 2 8Zm0 0v8q3 4 9 2M2 12q4 3 9 2m5-6v3m-4 5a5 5 0 1 0 10 0 5 5 0 1 0-10 0Z',
}
export function icon(k){
 if(k==='helm')return '<svg viewBox="0 0 64 64" fill="currentColor"><path d="M31 2 8 14l6 11 12 5zm2 0 23 12-6 11-12 5zM4 18l5 28 17 13-3-16-9-5-2-9 14 7 5 24V33L12 24zm56 0-5 28-17 13 3-16 9-5 2-9-14 7-5 24V33l19-9z"/><path d="m32 8-4 20 4 4 4-4z" fill="#80e1ff"/></svg>'
 return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(k==='pause'?4:1.9)+'" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[k]+'"/></svg>'
}

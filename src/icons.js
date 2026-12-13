const paths={
lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
sync:'M20 10a8 8 0 0 0-14-4L3 9m0-5v5h5M4 14a8 8 0 0 0 14 4l3-3m0 5v-5h-5',
share:'M8 11l8-5m-8 7 8 5M8 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0M22 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0M22 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
plus:'M12 5v14M5 12h14',back:'m13 6-6 6 6 6',forward:'m9 6 6 6-6 6',arrow:'M4 12h16m-6-6 6 6-6 6',
box:'M3 4h18v5H3zM5 9v11h14V9m-9 4h4',save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',upload:'M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5',
heart:'M12 20 4 12Q-1 4 7 4q3 0 5 4 2-4 5-4 8 0 3 8Z',
journal:'M5 3h13a1 1 0 0 1 1 1v17H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM4 18h15M8 3v15m3-10h5',
grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
chart:'M3 20h18M6 16v-5m6 5V4m6 12V8',edit:'M4 16 16 4q1-1 2 0l2 2q1 1 0 2L8 20l-5 1ZM14 6l4 4',
repeat:'M20 11a8 8 0 1 0-2 7M21 4v7h-7M12 8v5l3 1',
pin:'M12 22q-8-8-8-13a8 8 0 1 1 16 0q0 5-8 13M9 9a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
cup:'M3 9h14v4q0 6-7 6t-7-6zM17 10q5-1 4 2 0 3-4 3M2 22h17M8 2v3m4-3v3',
leaf:'M4 17C0 8 9 4 20 3q2 18-14 16M3 22 15 9',
flow:'M3 15c4-11 13 5 18-6M3 9c4-11 13 5 18-6M3 21c4-11 13 5 18-6',
play:'M8 5v14l11-7Z',pause:'M8 5v14m8-14v14',
x:'m6 6 12 12M18 6 6 18',check:'m4 13 5 5L20 6',
search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
trash:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 5v6m4-6v6',
bean:'M6 6a7 11 42 1 0 12 12A7 11 42 1 0 6 6ZM5 20q6 0 7-8t7-8',
clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 6v6l4 2',
book:'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15',
print:'M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zm11-3h1',
compare:'M3 7h17l-4-4M21 17H4l4 4',info:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 11v5M12 7v.5'
};
function icon(name,w=18){return '<svg width="'+w+'" height="'+w+'" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>'}
const drawings=[
`<ellipse cx="48" cy="44" rx="35" ry="31" fill="#fbf1cf"/><g transform="rotate(-14 49 44)"><path d="M49 24Q46 7 26 7q1 16 23 17Z" fill="#88a274"/><path d="M49 24q2-14 21-13-3 14-21 13Z" fill="#477c56"/><path d="M51 27 34 13M52 23l10-7"/><path d="M18 45Q21 20 49 23q21 2 26 17l4 5-5 4Q61 70 35 65 20 61 18 52l-4-5Z" fill="#f4c148"/><path d="m24 41 3-4m-1 6 .5-.5m2-1 .2-.2" stroke="#a47430"/><circle cx="59" cy="50" r="20.5" fill="#ffdc69"/><circle cx="59" cy="50" r="17" stroke="#b98027" fill="#fff9e3" stroke-width="1"/><g stroke="none" fill="#f6bf43">${Array.from({length:8},(_,i)=>'<path d="M61 48 73.7 47.7Q73 42 69 39Z" transform="rotate('+i*45+' 59 50)"/>').join('')}</g></g>`,
`<circle cx="48" cy="43" r="32" fill="#dfede6"/><path d="M36 43C29 33 43 21 48 10c4 9 15 20 14 28-1 14-20 17-26 5Z" fill="#87b9ae"/><path d="M39 35q-1 7 5 10" stroke="#fbfcf3" stroke-width="3"/><path d="M30 48q-23 4-20 11c4 17 79 14 76-2q0-6-20-9" fill="#cde3db"/><path d="M32 51c-35 12 54 18 36 2M37 55q9 5 24 0M22 28l5 4m-8 5 7 1m46-14-5 7m9 1-5 4" stroke="#347865"/>`,
`<circle cx="48" cy="42" r="32" fill="#f6e6d3"/><path d="M15 59q34-8 67 0c2 8-57 19-67 0Z" fill="#f3c799"/><path d="M71 35q15-6 12 5-2 8-15 9m4-10q10-4 5 3l-6 3" fill="#fffcf2" fill-rule="evenodd"/><path d="M18 34q5 29 29 28t27-28" fill="#fff9e9"/><ellipse cx="46" cy="34" rx="28" ry="7.4" fill="#fffbf8"/><ellipse cx="46" cy="35.5" rx="24.2" ry="4.8" fill="#d58b4d"/><path d="M31 35q8-2 16-2" stroke="#fce3b2"/><path d="M40 22q5-3 0-8-2-4 3-7m9 16q4-3 1-6t1-6" stroke="#98674d"/><path d="M53 45q-1 10-10 11 0-9 10-11Z" fill="#729477"/></svg>`.replace('</svg>',''),
`<circle cx="48" cy="42" r="32" fill="#f1e6de"/><circle cx="47" cy="41" r="26.5" fill="#fffcf6"/><path d="M47 19a22 22 0 0 1 0 44Z" fill="#e8b79c" stroke="none"/><path d="M47 23v3m0 30v3M29 41h3m30 0h3M47 29v12l-9 5" stroke-width="2.4"/><path d="M65 58q0-4 7-14 7 11 7 15a7 7 0 0 1-14-1Z" fill="#86b3a6"/><path d="M67 26q6 6 5 14" fill="none" stroke="#bb704c"/>`
];
function drawing(i){return '<svg width="94" height="82" class="drawing" viewBox="0 0 96 82" stroke="#294e43" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65" fill="none" aria-hidden="true">'+drawings[i]+'</svg>'}

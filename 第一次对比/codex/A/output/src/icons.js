const drawings={
 layers:'<path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 11 9 5 9-5M3 15l9 5 9-5"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1.3"/><rect x="14" y="3" width="7" height="7" rx="1.3"/><rect x="3" y="14" width="7" height="7" rx="1.3"/><rect x="14" y="14" width="7" height="7" rx="1.3"/>',
 files:'<path d="M8 3h8l4 4v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M15 3v5h5M9 12h8M9 16h6"/>',
 hist:'<path d="M3 10a9 9 0 1 1 .5 6M3 4v6h6"/><path d="M12 7v5l3 2"/>',reset:'<path d="M3.5 10.5a8.5 8.5 0 1 1 1.4 6M3.5 4.5v6h6"/>',
 down:'<path d="m7 10 5 5 5-5"/>',right:'<path d="m9 6 6 6-6 6"/>',arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',back:'<path d="M20 12H4m6-6-6 6 6 6"/>',
 building:'<path d="m3 9 9-6 9 6v12H3V9Z"/><path d="M8 21v-9h8v9M8 15h8M8 18h8"/>',stack:'<path d="m3 7 9-5 9 5-9 5-9-5Zm0 5 9 5 9-5M3 17l9 5 9-5"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v5m10-5v5M3 11h18"/>',
 search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',check:'<path d="m5 12 4 4L19 6"/>',x:'<path d="m6 6 12 12M18 6 6 18"/>',
 shield:'<path d="M12 2.5 20 6v6c0 4.5-2.8 7.2-8 10-5.2-2.8-8-5.5-8-10V6l8-3.5Z"/><path d="m8 12 2.5 2.7L16 9"/>',
 box:'<path d="m12 2 9 5v10l-9 5-9-5V7l9-5Z"/><path d="m3 7 9 5 9-5m-9 5v10M7 4.7l9 5"/>',
 person:'<circle cx="12" cy="8" r="3.7"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
 pen:'<path d="m15 5 4 4M4 20l4-1 13-13-3-3L5 16l-1 4ZM13 21h8"/>',
 wallet:'<path d="M21 8H5a2 2 0 0 1 0-4l13-1v5M3 6v13a2 2 0 0 0 2 2h16V8"/><path d="M21 12h-5v5h5"/>',send:'<path d="m21 3-7 18-4-8-8-4 19-6Z"/><path d="m10 13 6-6"/>',
 route:'<circle cx="5" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M7 5h8a4 4 0 0 1 0 8H9a3 3 0 0 0 0 6h8"/>',
 switch:'<path d="M3 7h17m-4-4 4 4-4 4M21 17H4m4-4-4 4 4 4"/>',list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.1M3 12h.1M3 18h.1"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>', split:'<path d="M12 21v-6m0 0L5 8V3m7 12 7-7V3M2 6l3-3 3 3m8 0 3-3 3 3"/>',
 tag:'<path d="M3 3h8l10 10-8 8L3 11V3Z"/><circle cx="7.5" cy="7.5" r="1"/>', pin:'<path d="M19 10c0 5-7 11-7 11s-7-6-7-11a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>'
};
function ic(name,size=18){return '<svg class="ic" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(drawings[name]||'')+'</svg>'}

const brand=(size=27)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="m16 2 12 6.8L16 16 4 8.8 16 2Z" fill="currentColor"/><path d="m4 12.3 10 6v10.2l-10-6V12.3Zm24 0-10 6v10.2l10-6V12.3Z" fill="currentColor"/></svg>';

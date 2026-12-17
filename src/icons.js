const shapes={
  profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-1c0-9 16-9 16 0v1H4z"/>',
  skills:'<path d="M12 1l2.7 8.3L22 12l-7.3 2.7L12 23l-2.7-8.3L2 12l7.3-2.7zM4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  swap:'<path d="M3 8h18l-4-4m4 12H3l4 4"/>',
  quest:'<path d="M12 2l8 5v6l-8 9-8-9V7l8-5Z"/><path d="M12 7v5m0 3v.5" stroke-width="2"/>',
  journey:'<path d="m12 2 2.2 3.8L13.6 16l-1.6 1.5-1.6-1.5L9.8 5.8 12 2Zm-6 13 2 1.7h8l2-1.7m-6 2v4m-1.2 1h2.4M5 6l-2 4 2 3m14-7 2 4-2 3"/>',
  continue:'<circle cx="12" cy="12" r="8.7"/><path d="m10 8 6 4-6 4z"/>',
  training:'<path d="m3 3 3.5 1L18 15.5 15.5 18 4 6.5 3 3Zm10.5 16.5 6-6M17 17l4.5 4.5m0-2-2 2M9.5 14l-3 3m-1.8-3.3 5.6 5.6M7 17l-4.5 4.5m0-2 2 2m9.8-13.8L17.7 4l3.4-1-1 3.5-4 4.1"/>',
  help:'<path d="M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2Zm0 0v15M5 8l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1"/>',
  settings:'<path d="m10 2 4 0 .7 2.6 2 .9 2.5-1.1 2.1 3.3-1.9 2V14l1.9 2.3-2.1 3.2-2.5-1-2 .9L14 22h-4l-.7-2.6-2-.9-2.5 1-2.1-3.2 1.9-2.2V9.9l-1.9-2.2 2.1-3.3 2.5 1.1 2-.9Z"/><circle cx="12" cy="12" r="3.8"/>',
  sound:'<path d="M3 9h4l5-4v14l-5-4H3Zm13-1q4 4 0 8m3-11q7 7 0 14"/>',
  mute:'<path d="M3 9h4l5-4v14l-5-4H3Zm13 0 6 6m0-6-6 6"/>',
  fullscreen:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  shrink:'<path d="M9 3v6H3m12-6v6h6M3 15h6v6m12-6h-6v6"/>',
  close:'<path d="m5 5 14 14M5 19 19 5"/>',
  arrow:'<path d="M3 12h18m-7-7 7 7-7 7"/>',
  bag:'<path d="M8 6V3h8v3M4 12q0-6 4-6h8q4 0 4 6v7q0 2-2 2H6q-2 0-2-2zM4 11l8 3 8-3m-8 2v3"/>',
  pause:'<path d="M8 5v14m8-14v14" stroke-width="3.3"/>',
  potion:'<path d="M9 3h6m-5 1v5a6.5 6.5 0 1 0 4 0V4M8 6h8"/><path fill="#e66858" stroke="none" d="M7 14q3-2 5 0t5 0a5 5 0 1 1-10 0"/>',
  hero:'<path d="m12 2 7 4 2 7-3-2v6l-4 4v-7l3-4-5 2-5-2 3 4v7l-4-4v-6l-3 2 2-7 7-4Zm0 0v7"/>',
  left:'<rect x="5" y="2" width="14" height="20" rx="7"/><path fill="currentColor" d="M12 2Q5 2 5 10h7Z"/>',
  right:'<rect x="5" y="2" width="14" height="20" rx="7"/><path fill="currentColor" d="M12 2q7 0 7 8h-7Z"/>',
  check:'<path d="m4 13 5 5L21 5"/>'
}
export const icon=key=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">'+shapes[key]+'</svg>'
export const key=k=>'<kbd>'+k+'</kbd>'

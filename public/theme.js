// Set the theme before the first paint, so a dark page never flashes white.
// src/interface/theme.ts owns the choice and applies the same rules.
(function(){
  var asked=new URLSearchParams(location.search).get('light'),saved=null
  try{saved=localStorage.getItem('brickyard.theme')}catch(e){/* optional */}
  document.documentElement.dataset.theme=asked?asked==='dusk'||asked==='dark'?'dark':'light':
    saved==='dark'||saved==='light'?saved:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'
})()

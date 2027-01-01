const glyphs = {
  anchor:
    '<circle cx="12" cy="4" r="2"/><path d="M12 6v15M8 9h8M3 13l-1 4 4-1M2.5 15Q4 20 12 22q8-2 9.5-7M21 13l1 4-4-1"/>',
  book: '<path d="M12 6C8 3 5 3 2 4v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-4-1-7 0-10 2v15M5 8l4 1m-4 3 4 1"/>',
  sound: '<path d="M4 9h4l5-5v16l-5-5H4zM17 8q4 4 0 8m3-11q7 7 0 14"/>',
  mute: '<path d="M3 9h4l6-5v16l-6-5H3zM17 10l5 5m0-5-5 5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  sunset: '<path d="M2 17h20M5 21h14M6 17a6 6 0 0 1 12 0M12 3v4M3 8l2 2m16-2-2 2M1 13l2 .7M23 13l-2 .7"/>',
  moon: '<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z"/><path d="M18 3v5m-2.5-2.5h5"/>',
  expand: '<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>',
  launch:
    '<path d="M2 16h9L21 8q2-3-2-2l-6 3-7-1-2 1 5 3-3 1-3-1-1 1 2 2M2 21h15"/><path d="M14 13l-3 5 1.8-.1 5.7-7.9"/>',
  trap: '<path d="m3 5 2 .4L8 10l11 4q4 2 1 3L4 13l-2-1zM10 11l2-6 1 .2 2 7.4M3 21h18"/>',
  scram:
    '<circle cx="12" cy="12" r="1.45" fill="currentColor"/><g fill="currentColor" stroke="none"><path id="blade" d="M9.3 10.4 3 6.9A10.3 10.3 0 0 0 3 17l6.3-3.5a3 3 0 0 1 0-3.1Z"/><use href="#blade" transform="rotate(120 12 12)"/><use href="#blade" transform="rotate(240 12 12)"/></g>',
  flag: '<path d="M4 22V3c5-4 10 5 17 0v12c-6 5-11-4-17 0M4 9q3-1.8 7 .6V4m0 3q6 2.9 10 0M4 12q3-2 8 0t9-1"/>',
  cam: '<path d="M3 7h4l2-3h6l2 3h4q1 0 1 1v11q0 1-1 1H3q-1 0-1-1V8q0-1 1-1Z"/><circle cx="12" cy="13" r="4"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  pause: '<path stroke-width="3.5" d="M8 5v14m8-14v14"/>',
  play: '<path d="M6 4v16l13-8z" fill="currentColor"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  hide: '<path d="M3 4h18v16H3zM3 15h18M8 15v5m8-5v5"/>',
  photo: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 0 0 17Z" fill="currentColor"/>',
};
export function icon(type) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' +
    glyphs[type] +
    '</svg>'
  );
}
export const $ = (id) => document.getElementById(id);
const button = (id, sign, title, txt = '') =>
  '<button id="' + id + '" title="' + title + '" aria-label="' + title + '">' + icon(sign) + txt + '</button>';
const crest =
  '<svg viewBox="0 0 90 54" class="crest" fill="currentColor"><g id="heraldry"><path d="M0 12h29l2 5H5zM6 20h25l2 5H11zM13 28h18l2 4H19zM21 35h13l2 4h-9z"/></g><use href="#heraldry" transform="translate(90 0) scale(-1 1)"/><path d="M45 0l2 5 5 .4-4 3.6 1.3 5L45 11l-4.5 3L42 9l-4-3.6 5-.4Z"/><g fill="none" stroke="currentColor" stroke-width="3.1"><circle cx="45" cy="19" r="3.5"/><path d="M45 23v25m-8-21h16M33 33q1 10 12 15 11-5 12-15M30 38l3-5 5 4m14 0 5-4 3 5"/></g></svg>';
export const views = [
  'Starboard bow',
  'Port quarter',
  'Flight deck',
  'Catapult 1',
  'Island',
  'Hangar bay',
  'Waterline',
  'Aircraft',
  'Practice bomb',
  'Deck crew',
  'Bow wave',
  'Stern wake',
];
export function buildUI() {
  $('ui').innerHTML = `
 <div id="survey" hidden aria-hidden="true"><svg></svg></div>
 <div id="distanceLabel" class="glass" hidden><output></output><button aria-label="Close ruler" title="Close ruler · D">${icon('close')}</button></div>
 <header>
  <section class="mark">${crest}<div><h1>USS ENTERPRISE</h1><div class="sub"><span id="hullid">CVN-65</span><i></i>1961 – 2012</div></div></section>
  <nav aria-label="Service year" id="timeline" class="glass">${[1963, 1986, 2012].map((y) => '<button id="year' + y + '" aria-pressed="false">' + y + '</button>').join('')}</nav>
  <nav aria-label="Viewer controls" id="tools">
  ${button('sunset', 'sunset', 'Sunset · L') + button('day', 'moon', 'Night lighting · N') + button('sound', 'mute', 'Hear crew and ship sounds · M') + button('log', 'book', 'Ship’s log and controls · I') + button('wide', 'expand', 'Fullscreen · F')}
  </nav>
 </header>
 <section id="airframe" hidden>
   <label class="aircraft-choice"><select id="model" aria-label="Aircraft type"></select>${icon('up')}</label>
   <div id="measure"></div>
   <div class="glass" id="angles"><button data-angle="side">Profile</button><button data-angle="top">Plan</button><button id="belly" data-angle="belly">Belly</button><button id="gear" aria-pressed="false">Gear</button><button id="parked" aria-pressed="false">Parked</button></div>
 </section>
 <nav id="crewViews" aria-label="Deck crew close-ups" hidden class="glass">
   <button data-crew="team">Tow team</button><button data-crew="driver">Driver</button><button data-crew="watch">On watch</button><button data-crew="maintenance">Maintenance</button><button data-crew="officer">Catapult officer</button>
 </nav>
 <section id="waterControls" hidden class="glass">
   <label for="throttle">Ship speed <output id="order">24 kn</output></label>
   <input type="range" id="throttle" min="0" max="30" value="24" step="1" aria-label="Ship speed in knots">
   <div class="ends"><span>Stop</span><span>30 kn</span></div>
   <div id="subViews" hidden>
     <button data-hull="shaft">Blades</button><button data-hull="screws">All four</button><button data-hull="bow">Bow</button><button data-hull="profile">Profile</button><button id="ruler" aria-pressed="false">Measure · D</button>
   </div>
 </section>
 <section id="event" class="glass" hidden>
   <div id="readout" aria-live="polite"></div>
   <div id="reactors" hidden>${Array.from({ length: 8 }, (_, i) => '<span>' + String(i + 1).padStart(2, '0') + '</span>').join('')}</div>
   <div id="guidance" hidden>
    ${button('port', 'left', 'Steer left')}<div id="scale"><span></span><i id="error"></i></div>${button('starboard', 'right', 'Steer right')}
   </div>
   <div id="actions"><button id="act"></button><button id="alt" hidden></button>${button('pause', 'pause', 'Pause · Space') + button('exit', 'close', 'End activity · Esc')}</div>
 </section>
 <footer>
  <div id="camera">
   <div id="views" class="glass" hidden>${views.map((v, i) => '<button data-view="' + i + '"><small>' + (i < 9 ? '0' + (i + 1) : 'CBW'[i - 9]) + '</small>' + v + '</button>').join('')}<button data-view="14"><small>G</small>Plane guard</button><button data-view="15"><small>U</small>Underwater</button><button data-view="16"><small>K</small>Hull profile</button><button data-view="17" title="Cycle through crew, cockpit, exhaust and bow details"><small>J</small>Next close-up</button></div>
   <button id="choose" aria-label="Choose camera" aria-expanded="false">${icon('cam')}<span id="viewname">Starboard bow</span>${icon('up')}</button>
   <div id="help">Drag to orbit <b>·</b> Scroll to zoom</div>
  </div>
  <nav id="ops" class="glass" aria-label="Flight deck activities">
   ${button('launch', 'launch', 'Catapult launch and practice drop', 'Launch') + button('trap', 'trap', 'Night trap', 'Night trap') + button('scram', 'scram', 'Reactor SCRAM drill', 'SCRAM drill') + button('flag', 'flag', 'May 1963 formation', '1963 salute')}
  </nav>
  <div id="helm"><div class="figures"><div><strong id="speed">24</strong> KN</div><div id="wing">CVW-1</div></div><button id="home" title="Return to starboard bow · R" aria-label="Reset camera">
  <svg viewBox="-33 -33 66 66"><circle r="29" stroke="currentColor" stroke-width="3" stroke-dasharray="1 4.062" fill="none"/><circle r="25" stroke="currentColor" stroke-width=".6" opacity=".65" fill="none"/>
  <path fill="var(--gold)" d="M0 -25l-3-6h6Z"/><g id="bearing"><path fill="currentColor" d="M0-21 8 13 0 8 -8 13Z"/><path fill="#283f4c" d="M0-17 0 6.6 5.8 10Z"/></g></svg></button></div>
 </footer>
 <dialog id="journal">
  <div class="topline"><small>SHIP’S LOG &nbsp; / &nbsp; 65</small>${button('back', 'close', 'Close log')}</div>
  <h2>USS Enterprise</h2><p class="motto">“Eight reactors, none faster.”</p>
  <p>The world’s first nuclear-powered aircraft carrier entered service on 25 November 1961. Powered by eight reactors and capable of over 30 knots, Big E completed 25 deployments before inactivation on 1 December 2012.</p>
  <dl><div><dt>Overall</dt><dd id="loa">1,123 ft</dd></div><div><dt>Beam</dt><dd id="beam">133 ft</dd></div><div><dt>Deck</dt><dd id="deckwidth">248 ft</dd></div><div><dt>Draft</dt><dd id="draft">39 ft</dd></div></dl>
  <p class="fine" id="dimensions"></p>
  <h3 id="chapter"></h3><p id="story"></p>
  <h3>On deck</h3><p>Drag to orbit. Scroll or pinch to zoom. Double-click to inspect a detail. Right-drag to pan. Choose a camera from the lower left. Press U to dive beside the propellers or K for a full hull profile. Press D and click two points on any model to measure their separation. Select Aircraft (8) or Practice bomb (9) for close-ups. Choose a type under the ship name. Compare profiles, wingspans and parked widths across years. Choose Practice bomb, then Launch for the A-4C in 1963, A-7E in 1986 or F/A-18E in 2012. The F-4B and F-14A fly clean.</p><p>Visit the deck crew (C), bow wave (B) or stern wake (W). Choose Plane guard (G) to ride alongside the rescue helicopter. Press 8 from that view to inspect it. Select On watch to walk with the green shirt or Driver for a moving view alongside the island. From Catapult officer, choose Launch to follow the signal and takeoff. Drag the ship speed slider in a water view to compare the foam and wake at different speeds. Speed changes are accelerated for viewing.</p>
  <div class="keys"><span><kbd>R</kbd> Reset</span><span><kbd>H</kbd> Hide controls</span><span><kbd>P</kbd> Save photo</span><span><kbd>Space</kbd> Pause</span></div>
  <p class="fine">A historical reconstruction with representative aircraft and fictional drills. Press M to hear Enterprise sailors over the ship’s sounds. The recordings date from 2011 and 2012. Press V to replay a voice or turn off automatic interviews.</p>
  ${button('showVoices', 'sound', 'Crew voices · V', 'Crew voices · V')}<br>
  <a href="https://www.history.navy.mil/browse-by-topic/ships/aircraft-carriers/enterprise.html" target="_blank" rel="noreferrer">U.S. Naval History and Heritage Command ↗</a>
 </dialog>`;
}

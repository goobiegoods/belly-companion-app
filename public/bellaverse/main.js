// bridge first (so her saved world is in place), then the house, then everything built on it.
import {ready} from './bridge.js';
await ready;
await import('./jar.js');
await import('./village.js');
await import('./log.js');await import('./bump.js');await import('./shop.js');await import('./cook.js');await import('./show.js');await import('./moments.js');
const {debug}=await import('./walk.js');
await import('./calm.js');await import('./zen.js');await import('./tonight.js');await import('./arrival.js');await import('./invite.js');await import('./juice.js');
if(location.hostname==='localhost')window.bella=debug;
document.documentElement.dataset.ready='1';

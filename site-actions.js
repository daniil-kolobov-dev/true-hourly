import {App} from './app.js';
import {localDefs} from './js/action-defs.js';
export function registerActions(actions){for(const d of localDefs(App.page))actions.register(d);}

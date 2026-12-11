import {publicAction} from '../js/action-defs.js';
export function registerActions(actions){actions.register({...publicAction,availability:'bridge',callerOrigins:['*']});}

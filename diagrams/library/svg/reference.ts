import type {DiagramReference} from '../../reference';
const reference:DiagramReference={
 command:'svg: <svg …>…</svg>',
 note:'SVG markup is the command body, not a /source attribute. Markup may span multiple lines and is sanitized before rendering.',
 attributes:[{name:'svg body',format:'SVG markup',description:'Static illustration with a viewBox. Unsafe markup is removed by the shared sanitizer.',example:'svg: <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="20"/></svg>',defaultValue:'Labelled triangle example'}],
 actions:[],events:[],
};
export default reference;

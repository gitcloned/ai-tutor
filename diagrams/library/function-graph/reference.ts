import type {DiagramReference} from '../../reference';
const reference:DiagramReference={
 command:'model: function-graph',
 note:'Defaults below are the Studio example defaults. Run syntax starts a fresh preview. In a lesson, updates to the same graph can retain its points.',
 attributes:[
  {name:'/equation',format:'y = expression',description:'Function of x. Supports +, −, *, /, ^, parentheses, sin, cos, abs, sqrt, pi and e.',example:'/equation: y = 2*x + 1',defaultValue:'y = 2*x + 1'},
  {name:'/action',format:'ask | plot | explore',description:'Choose how the student interacts with the graph. See action meanings below.',example:'/action: ask',defaultValue:'ask'},
  {name:'/targets',format:'Comma-separated numbers',description:'Requested x values (up to 20). In ask mode, each target coordinate must be reachable using the snap interval.',example:'/targets: 0,2,3',defaultValue:'0,2,3'},
  {name:'/x-range',format:'minimum,maximum',description:'Requested horizontal extent. The display adds padding and keeps the axes visible.',example:'/x-range: -5,9',defaultValue:'-5,9'},
  {name:'/y-range',format:'minimum,maximum',description:'Requested vertical extent. Include every target point inside the range.',example:'/y-range: -2,10',defaultValue:'-2,10'},
  {name:'/snap',format:'Number from 0.01 to 10',description:'Spacing between allowed pointer coordinates in ask mode; x spacing when tracing the curve.',example:'/snap: 1',defaultValue:'1'},
 ],
 actions:[
  {literal:'ask',description:'Hide the curve and accept plotted points. Check each attempt against the equation and target x values.',example:'/action: ask',scope:'Lesson syntax and Studio'},
  {literal:'plot',description:'Show the curve. Moving the pointer traces y at the selected x; no graph-point attempt is emitted.',example:'/action: plot',scope:'Lesson syntax and Studio'},
  {literal:'explore',description:'Show the curve and trace coordinates. Currently behaves like plot.',example:'/action: explore',scope:'Lesson syntax and Studio'},
  {literal:'reset',description:'Clear plotted points, retaining the graph mode and configuration.',example:'/action: reset',scope:'Lesson canvas only'},
  {literal:'remove',description:'Unpin the graph while keeping it in the notebook.',example:'/action: remove',scope:'Lesson canvas only'},
  {literal:'reveal',description:'Reveal curve button: switch to plot while retaining plotted points. The lesson equivalent is /action: plot.',example:'Reveal curve button',scope:'Studio button ID; not a syntax literal'},
  {literal:'clear',description:'Clear points button: clear attempts while retaining the configuration.',example:'Clear points button',scope:'Studio button ID; not a syntax literal'},
 ],
 events:[{
  name:'graph-point',when:'A student submits a point in ask mode, while interaction is enabled and the activity is incomplete. Hovering and repeated correct x values do not emit it.',
  purpose:'Let the tutor respond to an attempt, identify remaining targets and decide when the plotting activity is complete.',
  delivery:'Renderer onEvent callback. Studio logs it; the canvas adapter submits it to the tutor. Returning false rejects the attempt.',
  parameters:[
   {name:'type',type:'"graph-point"',description:'Event discriminator.'},
   {name:'model',type:'"function-graph"',description:'Renderer identifier.'},
   {name:'activityId',type:'string',description:'Identifier supplied by the host for this activity.'},
   {name:'equation',type:'string',description:'Equation being assessed.'},
   {name:'x',type:'number',description:'Submitted x coordinate.'},
   {name:'y',type:'number',description:'Submitted y coordinate.'},
   {name:'correct',type:'boolean',description:'Whether the point satisfies the equation and requested target constraints.'},
   {name:'complete',type:'boolean',description:'True when every configured target has a correct point.'},
   {name:'remaining',type:'number[]',description:'Target x values still needing a correct point.'},
  ],
  example:{type:'graph-point',model:'function-graph',activityId:'studio-function-graph',equation:'y = 2*x + 1',x:0,y:1,correct:true,complete:false,remaining:[2,3]},
 }],
};
export default reference;

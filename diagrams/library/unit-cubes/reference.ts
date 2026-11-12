import type {DiagramReference} from '../../reference';
const reference:DiagramReference={
 command:'model3d: cuboid-volume-01',
 note:'unit-cubes is the renderer name; cuboid-volume-01 is this lesson resource ID. Dimensions and animation stages come from its manifest.',
 attributes:[{name:'/action',format:'build-base | build-volume | same-volume | reset',description:'Run one of the manifest’s animation routines.',example:'/action: build-volume',defaultValue:'Omitted: empty cuboid in Studio'}],
 actions:[
  {literal:'build-base',description:'Build 12 cubes in one 4 × 3 layer.',example:'/action: build-base',scope:'Lesson syntax and Studio'},
  {literal:'build-volume',description:'Fill the 4 × 3 × 2 cuboid with 24 unit cubes.',example:'/action: build-volume',scope:'Lesson syntax and Studio'},
  {literal:'same-volume',description:'Show 24 cubes, then rearrange them from 4 × 3 × 2 to 6 × 2 × 2 to 8 × 3 × 1.',example:'/action: same-volume',scope:'Lesson syntax and Studio'},
  {literal:'reset',description:'Return to an empty 4 × 3 × 2 cuboid.',example:'/action: reset',scope:'Lesson syntax and Studio'},
  {literal:'remove',description:'Unpin the model while retaining it in the notebook.',example:'/action: remove',scope:'Lesson canvas only'},
 ],
 events:[
  {name:'view-changed',when:'The pointer is released after an enabled orbit drag. Reset view does not emit this event.',purpose:'Observe the chosen viewing angle; this is not an answer or mastery signal.',delivery:'Renderer callback, logged by Studio. The current canvas adapter does not forward it to the tutor.',parameters:[{name:'type',type:'"view-changed"',description:'Event discriminator.'},{name:'yaw',type:'number',description:'Horizontal rotation in radians.'},{name:'pitch',type:'number',description:'Vertical rotation in radians.'}],example:{type:'view-changed',yaw:-0.4,pitch:0.48}},
  {name:'animation-complete',when:'All stages of a Studio action finish successfully; aborted actions do not emit it.',purpose:'Observe completion of the visual demonstration, not student understanding.',delivery:'Studio action callback only. The lesson canvas uses its own playback lifecycle.',parameters:[{name:'type',type:'"animation-complete"',description:'Event discriminator.'},{name:'action',type:'string',description:'Completed routine ID.'},{name:'count',type:'number',description:'Final number of visible cubes.'}],example:{type:'animation-complete',action:'build-volume',count:24}},
 ],
};
export default reference;

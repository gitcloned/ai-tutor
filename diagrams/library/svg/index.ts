import type {DiagramDefinition} from '../../types';
import Renderer from './Renderer';
import reference from './reference';
import {sanitizeDiagram} from './sanitize';
const source='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 360"><path d="M80 280 L280 70 L480 280 Z" fill="#e5f2ed" stroke="#287867" stroke-width="3"/><text x="265" y="50" font-size="22">A</text><text x="55" y="310" font-size="22">B</text><text x="490" y="310" font-size="22">C</text></svg>';
const definition:DiagramDefinition={id:'svg',title:'SVG diagram',description:'Preview static illustrations, geometry and labels from safe SVG.',Renderer,size:{width:560,height:360},fields:[{key:'source',label:'SVG source',type:'textarea'}],defaults:{source},examples:[{title:'Labelled triangle',values:{source}}],actions:[],reference,parseSyntax:source=>{const match=source.trim().match(/^svg:\s*([\s\S]+)$/);if(!match)throw new Error("Start with svg: followed by SVG markup.");return {values:{source:match[1]}};},validate:v=>({source:sanitizeDiagram(v.source).content}),initial:()=>({}),syntax:v=>'svg: '+v.source,async act(_a,_c,state){return {state};}};
export default definition;

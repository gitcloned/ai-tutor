import type {DiagramProps} from '../../types';
import {sanitizeDiagram} from './sanitize';
export default function Renderer({config}:DiagramProps){const svg=sanitizeDiagram(config.source);return <div style={{width:'100%',height:'100%',display:'grid',placeItems:'center'}} dangerouslySetInnerHTML={{__html:svg.content}}/>;}

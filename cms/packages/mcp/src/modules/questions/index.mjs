import {crud,tool,object} from '../../shared/tools.mjs';
export function register(server,api){
 crud(server,api,'questions_questions','resources',d=>d.type==='question',{type:'question',data:{}});
 crud(server,api,'questions_sets','resources',d=>['practice-test','quiz'].includes(d.type),{data:{items:[]}});
 tool(server,'questions_validate','Validate a question or question-set document without saving it.',{document:object},async({document})=>{if(!['question','practice-test','quiz'].includes(document.type))throw new Error('Expected a question or question set.');await api.workspace();return api.request('/validate/resources','POST',document);},true);
}

// @vitest-environment jsdom
import React,{act,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {expect,it,vi} from 'vitest';
vi.mock('../src/journey/api',()=>({request:vi.fn()}));
import {request} from '../src/journey/api';
import TopicPicker from '../src/journey/TopicPicker';
import {getHome,type Assignment} from '../src/journey/learning';
it('selects leaves independently and expands branches without duplicates',async()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const nodes=[{id:'math',parentId:null,kind:'chapter',title:'Math'},{id:'chapter',parentId:'math',kind:'chapter',title:'Equations'},{id:'a',parentId:'chapter',kind:'concept',title:'First'},{id:'b',parentId:'chapter',kind:'concept',title:'Second'}].map(n=>({...n,order:0,phases:['learn'],path:[],subjectId:'math',topicId:n.id}));
 vi.mocked(request).mockResolvedValue([{id:'board',title:'Board',nodes}]);
 let latest:Assignment[]=[];
 function Harness(){const [value,set]=useState<Assignment[]>([]);latest=value;return React.createElement(TopicPicker,{grade:"8",value,onChange:set,onReady:()=>{}});}
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 await act(async()=>root.render(React.createElement(Harness)));
 const inputs=()=>[...host.querySelectorAll<HTMLInputElement>('input[type=checkbox]')];
 expect(host.querySelectorAll('details')).toHaveLength(2);
 await act(async()=>inputs()[2].click());
 expect(latest).toEqual([{topicId:'a',subjectId:'math'}]);expect(inputs()[3].checked).toBe(false);expect(inputs()[1].indeterminate).toBe(true);
 await act(async()=>inputs()[1].click());expect(latest.map(v=>v.topicId)).toEqual(['a','b']);
 await act(async()=>inputs()[2].click());expect(latest.map(v=>v.topicId)).toEqual(['b']);
 await act(async()=>root.unmount());host.remove();
});
it('resolves Garage IDs for child home labels',async()=>{
 vi.mocked(request).mockImplementation(async path=>{
 if(path.endsWith('/home'))return {subjects:[{subjectId:'math',topics:[{topicId:'a',status:'not_started'}]}],continueWith:null};
 if(path==='/garage/curriculum')return [{subjectId:'math',title:'Math',strands:[{title:'Algebra',units:[{title:'Equations',topics:[{id:'a',title:'First'}]}]}]}];
 throw new Error('Unexpected legacy request: '+path);
 });
 expect((await getHome('child')).subjects[0].topics[0].title).toBe('First');
});

import React,{useState,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {BookOpen,Shapes,MessageCircle,Star,Check,LockKeyhole,ArrowRight,ArrowLeft,Play,Camera,AudioLines,ChevronDown,ChevronRight,X} from 'lucide-react'
import './paper.css'

import {Practice,extras,roundsFor} from './practice'
const algebra=[
 ['Write one equation','Grade 9 refresher','One kite costs x and one spool costs y. What do two kites cost?',['2x','2y','x + y'],0,'Two kites cost x + x.'],
 ['The kite shop','Form a pair of equations','A kite costs x and a spool costs y. Two kites and a spool cost ₹70. A kite and two spools cost ₹50.',['2x + y = 50','x + 2y = 50','x + y = 50'],1,'Count one x for the kite and two copies of y for the spools.'],
 ['Where lines meet','Graphical solutions','Two lines cross at exactly one point. How many solutions do they share?',['None','One','Infinitely many'],1,'Each common point is a solution.'],
 ['Swap a variable','Substitution','If y = 4, what does 2x + y = 10 become?',['2x + 4 = 10','8 + y = 10','2x = 10'],0,'Replace only y with 4.'],
 ['Cancel a term','Elimination','Add x + y = 7 and x − y = 3. What remains?',['2y = 10','2x = 4','2x = 10'],2,'The y terms cancel. Add the right sides too.'],
 ['Compare the lines','Consistency','Which line has no point in common with x + y = 5?',['x + y = 6','2x + 2y = 10','x − y = 1'],0,'Look for parallel lines with different intercepts.'],
 ['Back to the shop','Word problems','Two kites and one spool cost ₹70. A kite and two spools cost ₹50. What does one kite cost?',['₹20','₹30','₹40'],1,'Double the first bill and subtract the second. That leaves three kites.']
]
const paths=[
 {subject:'Maths',name:'Linear equations',lessons:algebra},
 {subject:'Maths',name:'Coordinate geometry',lessons:extras[0]},
 {subject:'Science',name:'Motion',lessons:extras[1]}
]
const tabs=[['Learn',BookOpen],['Play',Shapes],['Ask',MessageCircle]]
const art=name=><div aria-hidden className={'art '+name}/>
function Demo(){
 const [tab,T]=useState(0),[counts,setCounts]=useState([1,1,1]),[path,choose]=useState(0),[lesson,L]=useState(null),[answer,A]=useState(null),[run,setRun]=useState(null),[best,save]=useState({}),[ask,Q]=useState(''),[preview,P]=useState(null)
 const main=useRef()
 const picker=useRef()
 const {subject,name,lessons:stops}=paths[path]
 const step=counts[path]
 const points=40+counts.reduce((sum,n)=>sum+10*(n-1),0)+Object.values(best).reduce((sum,n)=>sum+5*n,0)
 const item=stops[lesson],correct=item&&answer===item[4]
 const show=(t,l=null)=>{if(t===0&&l!==lesson){L(l);A(null)}T(t);P(null);requestAnimationFrame(()=>{main.current.scrollTop=t===0&&l===null?Math.max(0,(main.current.querySelector(".now")?.offsetTop??0)-116):0})}
 const open=i=>i<=step?show(0,i):P(i)
 return <div className="phone">
 <header><strong>Prodigy</strong><button onClick={()=>show(1)}><Star fill="#ffc535" color="#d58000" size={21}/> {points} pts</button><span>R</span></header>
 <main ref={main}>
 {tab===0&&(item?<section>
 <button className="back" onClick={()=>show(0)}><ArrowLeft size={18}/> My journey</button>
 <h1>{item[0]}</h1>{art(path||lesson===2?'hill':'shop')}
 <p>{item[2]}</p>{path===0&&lesson===1&&<><b>First bill · 2x + y = 70</b><p>Which equation matches the second bill?</p></>}
 {item[3].map((v,i)=><button className={'choice '+(answer===i?'selected':'')} key={v} onClick={()=>A(i)}>{v}</button>)}
 <p role="status">{answer!==null&&(correct?(lesson===step?'You got it!  +10 pts when you finish.':'You got it!'):item[5])}</p>
 {correct&&<button className="cta" onClick={()=>{if(lesson===step)setCounts(counts.map((n,i)=>i===path?n+1:n));show(0)}}>Finish <Check/></button>}
 </section>:<>
 <div className="intro"><button className="switch" onClick={()=>picker.current.showModal()} aria-haspopup="dialog">Grade 10 · {subject} <ChevronDown size={16}/></button><h1 className={path===1?'long':''}>{name}</h1><small>Raghu’s journey · {step} of {stops.length} stops complete</small>
 <dialog ref={picker} aria-label="My journeys">
 <button className="close" onClick={()=>picker.current.close()} aria-label="Close"><X/></button><h1>My journeys</h1>
 {['Maths','Science'].map(group=><div key={group}><h2>{group}</h2>{paths.map((p,i)=>group===p.subject&&<button key={p.name} className={'journey '+(i===path?'selected':'')} onClick={()=>{picker.current.close();choose(i);show(0)}}>
 <span>{p.name}<small>{counts[i]} of {p.lessons.length} complete · {p.lessons[counts[i]]?.[0]??'Review'}</small></span>{i===path?<Check size={18}/>:<ChevronRight size={18}/>}</button>)}</div>)}</dialog></div>
 <div className="map">
 {!path&&art('shop')}<div className={'art hill '+(path?'early ':'')+(step>=2?'painted':'')}/>
 {stops.map(([title,sub],i)=><button className={'stop '+(i===step?'now':i<step?'done':'')} key={title} onClick={()=>open(i)}>
 <span className="pin">{i===step?<Play fill="white" size={21}/>:i<step?<Check/>:<LockKeyhole size={17}/>}</span>
 <span>{i===step&&<em>You’re here</em>}<strong>{title}</strong><small>{sub}</small>{preview===i&&<small>Finish {stops[i-1][0]} first</small>}</span></button>)}
 </div></>)}
 {tab===1&&<Practice rounds={roundsFor(paths,counts)} {...{points,run,setRun,best,save}}/>}
 {tab===2&&<section className="ask"><h1>Ask Khan Sir</h1><p>What’s on your mind, Raghu?</p>{art('teacher')}<div className="tools"><button aria-label="Speak" onClick={()=>Q('Voice preview · Tell me which step feels tricky.')}><AudioLines size={36}/></button><button aria-label="Photo" onClick={()=>Q('Camera preview · Show me your equation and the last step you tried.')}><Camera size={30}/></button></div><p role="status">{ask||'Speak or show your work'}</p><button className="choice" onClick={()=>Q('One kite costs x. Two spools cost y + y. Together that’s x + 2y.')}>Why is it x + 2y? <ChevronRight/></button></section>}
 </main>
 {tab===0&&!item&&<footer><button className="cta" onClick={()=>open(Math.min(step,stops.length-1))}>{step===stops.length?'Review the final stop':'Continue'} <ArrowRight size={21}/></button></footer>}
 <nav>{tabs.map(([name,Icon],i)=><button key={name} aria-current={tab===i?'page':undefined} onClick={()=>show(i,i===0&&tab!==0?lesson:null)}><Icon size={25}/>{name}</button>)}</nav>
 </div>
}
createRoot(document.querySelector('#root')).render(<Demo/>)

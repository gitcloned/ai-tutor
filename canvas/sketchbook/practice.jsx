import React from 'react'
import {ArrowLeft,ArrowRight,ChevronRight,Check,Star} from 'lucide-react'

export const extras=[
 [
 ['Read a point','Ordered pairs','Which is the x-coordinate of (3, 7)?',['3','7','10'],0,'Read the first number.'],
 ['Find the quadrant','Signs of coordinates','Where does (−2, 5) lie?',['Quadrant I','Quadrant II','Quadrant III'],1,'Start at the origin and go left, then up.'],
 ['Plot a point','On the axes','Which point is on the y-axis?',['(3, 0)','(0, 3)','(3, 3)'],1,'On the y-axis, x is zero.']
 ],
 [
 ['Find the speed','Distance and time','A cyclist covers 12 km in 2 hours. What is the average speed?',['24 km/h','10 km/h','6 km/h'],2,'Divide distance by time.'],
 ['How far?','Constant speed','A bus travels at 20 km/h for 3 hours. How far does it go?',['60 km','23 km','40 km'],0,'Multiply speed by time.'],
 ['Travel time','Distance and speed','How long does 80 km take at a steady 40 km/h?',['1 hour','2 hours','4 hours'],1,'Divide distance by speed.']
 ]
]
const seeds=[
 [
 ['One book costs x. What do four books cost?',['x + 4','4x','4 + 4'],1,'Add x four times.'],
 ['A pen costs x and a pencil costs y. What do two pens and a pencil cost?',['2x + y','x + 2y','2xy'],0,'Two pens cost 2x. Add y for the pencil.'],
 ['Three notebooks at ₹x each and a ₹5 pen cost ₹35. Which equation fits?',['x + 5 = 35','5x + 3 = 35','3x + 5 = 35'],2,'The notebooks cost 3x and the pen adds 5.']
 ],
 [
 ['What is the y-coordinate of (8, 2)?',['8','2','6'],1,'Read the second number.'],
 ['Which point has x = −4 and y = 3?',['(3, −4)','(4, 3)','(−4, 3)'],2,'Write x first, then y.'],
 ['Start at the origin. Go 3 left and 2 up. Where are you?',['(−3, 2)','(3, 2)','(−2, 3)'],0,'Left means negative x, up means positive y.']
 ],
 [
 ['A runner covers 100 m in 20 seconds. Find the average speed.',['5 m/s','20 m/s','80 m/s'],0,'100 divided by 20 is 5.'],
 ['Which is a unit of speed?',['km','s','km/h'],2,'Speed is distance per unit of time.'],
 ['Who is faster?',['6 km in 2 h','8 km in 2 h','Same speed'],1,'Compare distances over the same time.']
 ]
]
export function roundsFor(paths,counts){
 return paths.flatMap(({name,subject,lessons},j)=>{
   const bank=seeds[j].slice()
   return lessons.slice(0,counts[j]).map(([title,,prompt,options,key,hint],i)=>{
     if(i)bank.push([j===0&&i===1?prompt+' Which equation matches the second bill?':prompt,options,key,hint])
     return {id:j+'-'+i,title,topic:subject+' · '+name,questions:bank.slice(-3).reverse()}
   }).reverse()
 })
}
export function Practice({rounds,points,run,setRun,best,save}){
 const round=rounds.find(r=>r.id===run?.id)
 const move=next=>{setRun(next);document.querySelector('main').scrollTop=0}
 if(!round)return <section className="rounds">
 <h1>Quick quizzes</h1>
 <div className="reward"><div><strong>{points>=60?'Paper crane unlocked!':(60-points)+' pts to your paper crane'}</strong><progress value={Math.min(points,60)} max="60"/></div><div className="art bird"/></div>
 <h2>From your lessons</h2>
 <small>3 questions per round · About 1 min</small>
 {rounds.map(r=><button className="round" key={r.id} onClick={()=>move({id:r.id,index:0,score:0})}>
 <span><small>{r.topic}</small><b>{r.title}</b><small>{best[r.id]!==undefined?'Best '+best[r.id]+'/3 · Play again':'Start round'}</small></span>
 <em><Star size={14} fill="#fcba17"/>{best[r.id]===3?'Done':'+'+(15-5*(best[r.id]??0))+' pts'}</em><ChevronRight size={18}/></button>)}
 <small>Earn 5 pts per correct answer. Beat your best to earn the difference on a replay.</small>
 </section>
 if(run.index===3)return <section className="ask"><h1>Round complete</h1><div className="art bird"/><h2>{run.score} of 3 correct · +{run.earned} pts</h2><p>{run.score===3?'All three right!':'Try again to improve your score.'}</p>{run.unlocked&&<p>You unlocked the paper crane!</p>}<button className="cta" onClick={()=>move(null)}>More rounds <ArrowRight/></button></section>
 const [prompt,options,key,hint]=round.questions[run.index]
 const answered=run.pick!==undefined
 function next(){
   const score=run.score+Number(run.pick===key)
   const earned=5*Math.max(0,score-(best[round.id]??0))
   if(run.index===2)save({...best,[round.id]:Math.max(score,best[round.id]??0)})
   move({id:run.id,index:run.index+1,score,earned,unlocked:points<60&&points+earned>=60})
 }
 return <section><button className="back" onClick={()=>move(null)}><ArrowLeft size={18}/> All rounds</button><h2>{round.title}</h2>
 <small>Question {run.index+1} of 3</small><progress value={run.index+1} max="3"/>
 <p>{prompt}</p>{options.map((o,i)=><button key={o} disabled={answered} className={'choice '+(answered&&key===i?'right':run.pick===i?'miss':'')} onClick={()=>setRun({...run,pick:i})}>{o}{answered&&key===i&&<Check size={18}/>}</button>)}
 {answered&&<><p role="status">{run.pick===key?'That’s right! ':''}{hint}</p><button className="cta" onClick={next}>{run.index===2?'See results':'Next question'} <ArrowRight/></button></>}</section>
}

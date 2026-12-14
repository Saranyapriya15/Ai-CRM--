import {useEffect,useRef,useState} from "react";
import {Sun,Moon,Monitor,ChevronRight} from "lucide-react";
import {isoDay,compact,money,totalValue,type Customer} from "./model";

const defaults={theme:"System",motion:true,reminders:true,target:1000000};
type Options=typeof defaults;
function readOptions(){
  try{return {...defaults,...JSON.parse(localStorage.getItem("nova-ui-3")||"{}")} as Options}
  catch{return defaults}
}
export function useExperience(page:string,ready:boolean){
 const [prefs,update]=useState(readOptions);
 const [day,tick]=useState(isoDay);
 const [events,log]=useState<string[]>([]);
 function change(part:Partial<Options>){
   const next={...prefs,...part};update(next);
   try{localStorage.setItem("nova-ui-3",JSON.stringify(next))}catch{}
 }
 useEffect(()=>{
   const q=matchMedia("(prefers-color-scheme: dark)");
   const apply=()=>{
     document.documentElement.dataset.theme=(prefs.theme==="Dark"||(prefs.theme==="System"&&q.matches))?"dark":"light";
     document.documentElement.dataset.motion=prefs.motion?"yes":"no";
   };
   apply();q.addEventListener("change",apply);
   return ()=>q.removeEventListener("change",apply);
 },[prefs.theme,prefs.motion]);
 useEffect(()=>{
   const check=()=>tick(isoDay());
   const id=setInterval(check,30000);window.addEventListener("focus",check);
   return ()=>{clearInterval(id);window.removeEventListener("focus",check)}
 },[]);
 useEffect(()=>{
   if(!ready||!prefs.motion||matchMedia("(prefers-reduced-motion: reduce)").matches||!window.IntersectionObserver)return;
   const observer=new IntersectionObserver(entries=>entries.forEach(e=>{
     if(e.isIntersecting){observer.unobserve(e.target);e.target.classList.add("arrive")}
   }));
   document.querySelectorAll("main .task,main .record,main .goal").forEach(el=>{
     if(el.getBoundingClientRect().top>=innerHeight)observer.observe(el)
   });
   return ()=>observer.disconnect();
 },[page,ready,prefs.motion]);
 function record(message:string){
   const time=new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});
   log(old=>[time+" · "+message,...old].slice(0,20))
 }
 return {prefs,change,day,record,events}
}
type UI=ReturnType<typeof useExperience>;
export function Preferences({prefs,change}:UI){
 return <div className="prefs">
 <strong>Appearance</strong>
 <div className="modes">{["Light","Dark","System"].map((t,i)=>{
   const Icon=[Sun,Moon,Monitor][i];
   return <button key={t} aria-pressed={prefs.theme===t} onClick={()=>change({theme:t})}><Icon size={16}/>{t}</button>
 })}</div>
 <label>Interface motion <input type="checkbox" role="switch" checked={prefs.motion} onChange={e=>change({motion:e.target.checked})}/></label>
 <label>Reminder badge <input type="checkbox" role="switch" checked={prefs.reminders} onChange={e=>change({reminders:e.target.checked})}/></label>
 <p>Preferences apply to this browser. Your device’s reduced motion setting takes priority.</p>
 </div>
}
export function Counter({value,format}:{value:number;format:(n:number)=>string}){
 const el=useRef<HTMLSpanElement>(null);
 const fn=useRef(format);
 useEffect(()=>{fn.current=format},[format]);
 useEffect(()=>{
   const node=el.current;
   if(!node||document.documentElement.dataset.motion==="no"||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
   const start=performance.now();let id=0;
   function frame(t:number){
     const progress=Math.min(1,Math.max(0,(t-start)/490));
     if(node)node.textContent=progress===1?fn.current(value):fn.current(Math.round(value*(1-(1-progress)**3)));
     if(progress<1)id=requestAnimationFrame(frame)
   }
   id=requestAnimationFrame(frame);return ()=>cancelAnimationFrame(id);
 },[value]);
 return <span ref={el}>{format(value)}</span>
}
export function Goal({ui,customers,edit}:{ui:UI;customers:Customer[];edit:()=>void}){
 const {day,prefs:{target}}=ui;
 const won=totalValue(customers.filter(c=>c.won_at&&c.won_at.slice(0,7)===day.slice(0,7)&&c.won_at<=day));
 const pct=Math.floor(won/target*100);
 return <button className="goal panel" onClick={edit} title={money(won)+" of "+money(target)}>
 <svg width="54" height="54" viewBox="0 0 54 54" aria-hidden><circle cx="27" cy="27" r="23" fill="none" stroke="var(--line)" strokeWidth="5"/><circle cx="27" cy="27" r="23" fill="none" stroke="var(--purple)" strokeWidth="5" pathLength="100" strokeLinecap="round" transform="rotate(-90 27 27)" strokeDasharray={Math.min(100,pct)+" 100"}/></svg>
 <span><b>Monthly sales target</b><small>{compact(won)} won of {compact(target)}</small></span>
 <strong>{pct}%</strong><span className="goalNote">{won>=target?"Target reached":compact(target-won)+" remaining"}</span><ChevronRight size={17}/>
 </button>
}

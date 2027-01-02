const $=s=>document.querySelector(s)
const icon=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>'

const paths={
 search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6',
 settings:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 themes:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 3v18M15 5v14M18 6v12',
 add:'M12 4v16M4 12h16', filter:'M3 5h18M6 12h12M10 19h4',
 week:'M4 5H20V21H4Z M4 10H20 M8 3V7 M16 3V7 M8 15H10',
 overview:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 lists:'M3 5h18v14H3zM9 5v14M15 5v9',
 agenda:'M4 6H5 M4 12H5 M4 18H5 M9 6H20 M9 12H20 M9 18H20',
 blocks:'M4 3H20V9H4Z M4 13H20V21H4Z',down:'M6 9l6 6 6-6'
}
const all=s=>Array.from(document.querySelectorAll(s))
const tabs=all('footer button'),modes=all('#switch button')
for(const id of ['search','settings','themes','add','filter']) $('#'+id).innerHTML=icon(paths[id])
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const sheet=$('dialog'),content=$('#content'),tasks=$('#tasks'),nav=$('nav')
function el(parent,tag,cls='',value=''){
 const node=document.createElement(tag)
 node.className=cls
 node.textContent=value
 parent.append(node)
 return node
}
function button(parent,label,action,cls=''){
 const b=el(parent,'button',cls,label)
 b.type='button'
 b.onclick=action
 return b
}
function motion(node,frames,duration=450,delay=0){
 if(!reduce.matches)return node.animate(frames,{duration,delay,easing:'cubic-bezier(.2,.8,.22,1)',fill:'backwards'})
}
function enter(node,i=0,d=0){
 motion(node,[{opacity:0,transform:'translate('+d*42+'px,18px)'},{opacity:1,transform:'none'}],480,Math.min(i,8)*48)
}
function press(node,on){node.setAttribute('aria-pressed',String(on))}
for(let i=0;i<42;i++){
 const star=el($('#stars'),'i')
 star.style.cssText='left:'+i*73%100+'%;top:'+i*i*17%45+'%;animation-delay:-'+i/7+'s'
}
let theme=0
function applyTheme(n){
 theme=n
 const [,tones,,hills,[accent]]=presets[n],solid=n>=solidStart
 const [base,panel,tile,fg]=solid?tones:[hills[5],hills[4],hills[3],'#ffffff']
 for(const [key,val] of Object.entries({base,panel,tile,fg,accent}))document.body.style.setProperty('--'+key,val)
 document.body.classList.toggle('light',n>=solidStart+6)
 $('#scenery').hidden=solid
 if(!solid){
  paint($('#sky'),n,.6)
  motion($('#scenery'),[{opacity:0},{opacity:1}],700)
 }
 $('#themes').title='Themes · '+presets[n][0]
}
applyTheme(0)
const today=new Date()
today.setHours(12,0,0,0)
function key(date){return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')}
const when=s=>new Date(s+'T12:00')
function shift(s,n){const d=when(s);d.setDate(d.getDate()+n);return key(d)}
const now=key(today),fmt=(s,options)=>when(s).toLocaleDateString('en-US',options)
const short=s=>fmt(s,{month:'short',day:'numeric'})
let day=now,view=0,blocks=false,filter='',lists=['Studio','Personal'],items=[],serial=2
const colors=['#8be1c7','#ffc17c','#ceb2ff','#94ceff','#ffa9a0']
function seed(offset,title,time='',tag='',duration=30,done=false){
 items.push({place:typeof offset==='number'?shift(now,offset):offset,title,time,tag,duration,done,notes:'',subs:[],color:colors[items.length%5]})
}
seed(0,'Walk by the river','07:30','Personal',30,true)
seed(0,'Sketch the new wordmark','09:00','Studio',90)
items[1].notes='Try the narrow lettering on the poster too.'
items[1].subs=[{text:'Collect references',done:true},{text:'Draw three variations'},{text:'Send shortlist to Mira'}]
seed(0,'Review proofs with Mira','11:30','Studio',45)
seed(0,'Pick up film rolls','14:00','Errands')
seed(0,'Climbing with Leo','18:30','Personal',90)
seed(0,'Water the basil')
;['Plan the week','Send print files','Check the framing','Book train tickets','Visit the print studio','Collect posters','Farmers’ market','Call Grandma','Sort receipts','Buy flowers','Order coffee','Read the brief'].forEach((name,i)=>seed(i<6?i-6:i-5,name,i%2?'10:00':'16:00','',30,i<6))
seed('0','Choose a paper stock','','Studio')
seed('0','Update portfolio','','Studio')
seed('1','Fix the bike light','','Errands')
seed('1','Book a pottery class')
const week=()=>Array.from({length:7},(_,i)=>shift(day,i-(when(day).getDay()+6)%7))
const matches=t=>!t.deleted&&!t.archived&&(!filter||t.tag===filter)
const sorted=arr=>arr.sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'))
const label=p=>lists[p]??short(p)
function jump(date,mode=0){
 const d=date<day?-1:1
 day=date
 view=mode
 sheet.close()
 render(d)
}
tabs.forEach((b,i)=>{
 b.insertAdjacentHTML('afterbegin',icon([paths.week,paths.overview,paths.lists][i]))
 b.onclick=()=>{const d=Math.sign(i-view);view=i;render(d)}
})
modes.forEach((b,i)=>{
 b.innerHTML=icon(i?paths.blocks:paths.agenda)
 b.onclick=()=>{blocks=!!i;render(i?1:-1)}
})
$('#home').onclick=()=>jump(now)
$('#date').onclick=()=>view===2?archive():calendar()
$('#add').onclick=()=>edit()
for(let i=0;i<7;i++)button(nav,'',()=>jump(week()[i]))
let visible=[]
function progress(){
 const done=visible.filter(t=>t.done).length
 $('#count').textContent=done+' / '+visible.length
 $('#progress').setAttribute('stroke-dasharray',(visible.length?100*done/visible.length:0)+' 100')
}
function render(direction=0,keep=false){
 if(!keep)$('article').scrollTop=0
 const days=week()
 const range=short(days[0])+' – '+short(days[6])
 $('#date').textContent=view===2?'Archive':view===1?range:fmt(day,{weekday:'long',month:'long',day:'numeric'})
 $('#date').insertAdjacentHTML('beforeend',icon(paths.down))
 $('h1').textContent=view===2?'Lists':view===1?'Overview':day===now?'Today':fmt(day,{weekday:'long'})
 $('#home').hidden=day===now&&!view
 nav.hidden=!!view
 nav.style.setProperty('--x',days.indexOf(day)*100+'%')
 days.forEach((s,i)=>{
  const b=nav.children[i]
  b.replaceChildren()
  el(b,'small','',fmt(s,{weekday:'short'}).slice(0,2))
  b.append(String(when(s).getDate()))
  el(b,'i').style.opacity=items.some(t=>matches(t)&&t.place===s)?1:0
  press(b,s===day)
 })
 tabs.forEach((b,i)=>press(b,i===view))
 $('footer').style.setProperty('--x',view*100+'%')
 $('#switch').hidden=!!view
 $('#switch').style.setProperty('--x',blocks?'100%':'0%')
 modes.forEach((b,i)=>press(b,!!i===blocks))
 press($('#filter'),!!filter)
 $('section strong').textContent=view===2?'All lists':view?'This week':blocks?'Schedule':'Agenda'
 const places=view===2?Object.keys(lists).filter(k=>lists[k]!=null):view?days:[day]
 visible=items.filter(t=>matches(t)&&places.includes(t.place))
 progress()
 tasks.replaceChildren()
 tasks.className=!view&&blocks?'blocks':''
 if(filter)button(tasks,'#'+filter+'  ×',()=>{filter='';render()},'chip')
 if(view===1){
  const bar=el(tasks,'div','spread')
  button(bar,'‹ Previous',()=>jump(shift(day,-7),1),'chip')
  button(bar,'Next week ›',()=>jump(shift(day,7),1),'chip')
 }
 let index=0
 for(const p of places){
  const rows=sorted(visible.filter(t=>t.place===p))
  const container=el(tasks,'div',tasks.className?'':'group')
  if(view){
   const bar=el(container,'div','spread')
   const title=view===2?lists[p]:fmt(p,{weekday:'short',month:'short',day:'numeric'})
   const open=button(bar,title,()=>view===2?manageList(p):jump(p))
   open.style.fontWeight='650'
   el(bar,'small','',rows.length)
   button(bar,'＋',()=>edit(null,p),'square').ariaLabel='Add to '+title
   enter(container,index++,direction)
  }
  if(!rows.length&&!view)button(container,'＋   Add a task for '+short(day),()=>edit(),'menu')
  for(const t of rows){
   const r=row(container,t,!view&&blocks)
   if(!view)enter(r,index++,direction)
  }
 }
 if(view===2)button(tasks,'＋ New list',()=>manageList(),'chip')
 if(!keep)enter($('h1'))
}
function row(parent,t,timed=false,source=false){
 const r=el(parent,'div','row')
 r.record=t
 r.style.setProperty('--tone','color-mix(in srgb,'+t.color+' 73%,var(--fg))')
 const check=button(r,'',()=>{
  t.done=!t.done
  sync()
  progress()
  if(t.done)celebrateCompletion()
 },'check')
 check.ariaLabel='Complete '+t.title
 function sync(){press(check,t.done);r.classList.toggle('done',t.done)}
 sync()
 const b=button(r,'',()=>edit(t),'edit')
 el(b,'span','',t.title)
 const meta=[source?label(t.place):'',t.tag?'#'+t.tag:'',t.subs.length?'✓ '+t.subs.filter(s=>s.done).length+'/'+t.subs.length:'',timed&&!t.time?'Anytime':''].filter(Boolean)
 if(meta.length)el(b,'small','',meta.join('   ·   '))
 if(t.time){
  const mins=+t.time.slice(0,2)*60+ +t.time.slice(3)+t.duration
  const end=String(Math.floor(mins/60)%24).padStart(2,'0')+':'+String(mins%60).padStart(2,'0')
  el(r,'time','',t.time+(timed?'\n'+end:''))
  if(timed)r.style.minHeight=Math.min(160,54+t.duration*.6)+'px'
 }
 return r
}
function panel(title){
 $('#heading').textContent=title
 content.replaceChildren()
 if(!sheet.open)sheet.showModal()
 else enter(content)
 sheet.scrollTop=0
}
$('#closeSheet').onclick=()=>{
 const a=motion(sheet,[{transform:'none'},{transform:'translateY(102%)'}],240)
 if(a)a.onfinish=()=>sheet.close()
 else sheet.close()
}
sheet.onclick=e=>{if(e.target===sheet&&e.clientY<sheet.getBoundingClientRect().top)sheet.close()}
function menu(title,value,fn){
 const b=button(content,'',fn,'menu')
 el(b,'span','',title)
 el(b,'small','',value)
 b.append('›')
}
function gallery(flat=theme>=solidStart){
 panel('Themes')
 const bar=el(content,'div','wrap')
 for(const [i,name] of ['Glass','Solid'].entries())press(button(bar,name,()=>gallery(!!i),'chip'),flat===!!i)
 const grid=el(content,'div','grid')
 presets.forEach(([name],i)=>{
  if((i>=solidStart)!==flat)return
  const b=button(grid,'',()=>{
   applyTheme(i)
   Array.from(grid.children).forEach(k=>press(k,k===b))
   motion(b,[{scale:'.88'},{scale:'1.05'},{scale:'1'}])
  })
  swatch(el(b,'canvas'),i)
  b.append(name)
  press(b,i===theme)
  enter(b,grid.children.length-1)
 })
 button(content,'Done',()=>sheet.close(),'primary')
}
$('#themes').onclick=()=>gallery()
function calendar(s=day){
 panel('Calendar')
 const d=when(s)
 d.setDate(1)
 const bar=el(content,'div','spread')
 for(const n of [-1,1]){
  if(n===1)el(bar,'b','',fmt(key(d),{month:'long',year:'numeric'}))
  button(bar,n<0?'‹':'›',()=>calendar(key(new Date(d.getFullYear(),d.getMonth()+n,1,12))),'square').ariaLabel=n<0?'Previous month':'Next month'
 }
 const grid=el(content,'div','month')
 for(const c of 'MTWTFSS')el(grid,'small','',c)
 for(let i=0;i<(d.getDay()+6)%7;i++)el(grid,'div')
 const month=d.getMonth()
 while(d.getMonth()===month){
  const p=key(d)
  const b=button(grid,d.getDate(),()=>jump(p))
  press(b,p===day)
  el(b,'i').style.opacity=items.some(t=>!t.deleted&&!t.archived&&t.place===p)?1:0
  d.setDate(d.getDate()+1)
 }
 button(content,'Today',()=>jump(now),'chip')
}
function search(){
 panel('Search')
 const input=el(content,'input')
 input.placeholder='Search tasks, notes, tags or subtasks'
 input.type='search'
 const results=el(content,'div')
 input.oninput=()=>{
  results.replaceChildren()
  const q=input.value.toLowerCase().trim().replace(/^#/,'')
  for(const t of items){
   if(!t.archived&&!t.deleted&&[t.title,t.notes,t.tag,...t.subs.map(s=>s.text)].join(' ').toLowerCase().includes(q))row(results,t,false,true)
  }
  if(!results.children.length)el(results,'p','','No matches')
 }
 input.oninput()
 input.focus()
}
$('#search').onclick=search
$('#filter').onclick=()=>{
 panel('Filter by tag')
 const wrap=el(content,'div','wrap')
 for(const tag of new Set(['',...items.filter(t=>!t.deleted&&!t.archived).map(t=>t.tag)])){
  press(button(wrap,tag?'#'+tag:'All tasks',()=>{filter=tag;sheet.close();render(1)},'chip'),tag===filter)
 }
}
const archived=new Map()
let timer
function undo(message,reverse){
 clearTimeout(timer)
 const toast=$('#toast')
 toast.hidden=false
 toast.textContent=message
 button(toast,'Undo',()=>{reverse();toast.hidden=true;render(1,true)})
 timer=setTimeout(()=>toast.hidden=true,5000)
}
function manageList(id){
 panel(id?'Edit list':'New list')
 const form=el(content,'form')
 const input=el(form,'input')
 input.placeholder='List name'
 input.maxLength=32
 input.required=true
 input.value=lists[id]||''
 const bar=el(form,'div','spread')
 if(id)button(bar,'Archive list',()=>{
  const name=lists[id]
  const affected=items.filter(t=>t.place===id)
  archived.set(id,name)
  lists[id]=null
  affected.forEach(t=>t.archived=name)
  sheet.close()
  render()
  undo('List archived',()=>restoreList(id,name))
 })
 el(bar,'button','primary','Save list')
 form.onsubmit=e=>{
  e.preventDefault()
  if(!input.value.trim())return input.focus()
  lists[id??serial++]=input.value.trim()
  sheet.close()
  view=2
  render(1)
 }
 input.focus()
}
function restoreList(id,name){
 archived.delete(id)
 lists[id]=name
 items.filter(t=>t.place===id).forEach(t=>delete t.archived)
}
function archive(){
 panel('Archive')

 for(const [id,name] of archived)menu(name,'Restore list',()=>{restoreList(id,name);render();archive()})
 for(const t of items.filter(t=>t.deleted&&!t.archived))menu(t.title,'Restore',()=>{t.deleted=false;render();archive()})
 if(!content.children.length)el(content,'p','','No archived lists or removed tasks.')
}
function settings(){
 panel('Settings')
 menu('Themes',presets[theme][0],()=>gallery())
 menu('Compact tasks',document.body.classList.contains('compact')?'On':'Off',()=>{document.body.classList.toggle('compact');settings()})
 menu('Archive','Restore items',archive)
 menu('Account','Local demo',()=>{
  panel('Account')
  el(content,'p','','Personal workspace · Sample data only. Reload to reset changes.')
  menu('Cloud sync','Off',syncInfo)
 })
 menu('Cloud sync','Off',syncInfo)
 menu('Quick guide','',guide)
}
function syncInfo(){
 panel('Cloud sync')
 el(content,'b','','Local preview')
 el(content,'p','','Google Drive is disconnected. The prototype keeps changes in memory and never contacts your account.')
 menu('Back to settings','',settings)
}
function guide(){
 panel('Quick guide')
 el(content,'p','','Swipe left or right to change days. Tap the date to open a month. In Overview, swipe to change weeks.')
 el(content,'p','','Tap a task to add notes, tags and subtasks. Choose a list instead of a date to move it off the calendar.')
 el(content,'p','','Tap a list name to rename or archive it. Tap the W to return to this menu.')
}
$('#settings').onclick=settings
$('#tools').onclick=()=>{
 panel('Wisp')
 menu('Calendar',short(day),()=>calendar())
 menu('Search','All tasks',search)
 menu('Themes',presets[theme][0],()=>gallery())
 menu('Archive','',archive)
 menu('Settings','',settings)
 menu('Quick guide','',guide)
}
function edit(task,place=view===2?Object.keys(lists).find(k=>lists[k])??day:day){
 panel(task?'Edit task':'New task')
 const t=task?structuredClone(task):{title:'',place,time:'',duration:30,tag:'',notes:'',subs:[],done:false,color:colors[items.length%5]}
 const form=el(content,'form')
 form.innerHTML=`
 <label>Task<input name="title" required maxlength="90" placeholder="What needs doing?"></label>
 <label>Destination<select name="dest"><option value="day">Calendar</option></select></label>
 <div id="schedule">
 <label>Date<input type="date" name="date" min="1000-01-01" max="9999-12-31" required></label>
 <div class="spread"><label>Start<input type="time" name="time"></label><label>Minutes<input type="number" name="duration" min="1" max="1440" required></label></div>
 </div>
 <label>Tag<input name="tag" maxlength="30" placeholder="Studio, Personal…" list="tags"></label><datalist id="tags"></datalist>
 <label>Notes<textarea name="notes" rows="2" placeholder="Add context or a link"></textarea></label>
 <b>Subtasks</b><div id="subs"></div>
 <div class="spread"><input id="sub" placeholder="Add a step" maxlength="90" aria-label="New subtask"><button type="button" class="square" id="plus" aria-label="Add subtask">＋</button></div>
 <div class="spread actions"><button type="button" id="remove">Delete</button><button class="primary">Save task</button></div>`
 const f=form.elements
 for(const k of ['title','tag','notes','time','duration'])f.namedItem(k).value=t[k]
 for(const tag of new Set(items.map(x=>x.tag).filter(Boolean)))$('#tags').append(new Option(tag,tag))
 lists.forEach((name,i)=>{if(name)f.dest.add(new Option(name,i))})
 f.dest.value=lists[t.place]?t.place:'day'
 f.date.value=lists[t.place]?day:t.place
 f.dest.onchange=()=>{
  const off=f.dest.value!=='day'
  $('#schedule').hidden=off
  for(const k of ['date','time','duration'])f[k].disabled=off
 }
 f.dest.onchange()
 function draw(){
  $('#subs').replaceChildren()
  t.subs.forEach((s,i)=>{
   const bar=el($('#subs'),'div','line')
   const b=button(bar,s.done?'✓':'○',()=>{s.done=!s.done;draw()},'square')
   press(b,!!s.done)
   b.ariaLabel='Complete step'
   const field=el(bar,'input')
   field.ariaLabel='Step '+(i+1)
   field.value=s.text
   field.oninput=()=>s.text=field.value
   button(bar,'×',()=>{t.subs.splice(i,1);draw()},'square').ariaLabel='Remove step'
  })
 }
 function addSub(){
  if(!$('#sub').value.trim())return
  t.subs.push({text:$('#sub').value.trim(),done:false})
  $('#sub').value=''
  draw()
  enter($('#subs').lastChild)
 }
 $('#plus').onclick=addSub
 $('#sub').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();addSub()}}
 draw()
 $('#remove').hidden=!task
 $('#remove').onclick=()=>{
  task.deleted=true
  sheet.close()
  render(0,true)
  undo('Task deleted',()=>task.deleted=false)
 }
 form.onsubmit=e=>{
  e.preventDefault()
  const title=f.namedItem('title').value.trim()
  if(!title)return f.namedItem('title').focus()
  addSub()
  const scheduled=f.dest.value==='day'
  Object.assign(t,{title,place:scheduled?f.date.value:f.dest.value,time:scheduled?f.time.value:'',
   duration:+f.duration.value||30,tag:f.tag.value.trim().replace(/^#/,''),notes:f.notes.value,subs:t.subs.filter(s=>s.text.trim())})
  if(task)Object.assign(task,t)
  else items.push(t)
  if(filter!==t.tag)filter=''
  if(scheduled)day=t.place
  view=scheduled?0:2
  sheet.close()
  render(1)
  const target=all('#tasks .row').find(r=>r.record===(task||t))
  target?.scrollIntoView({block:'center'})
 }
 if(!task)f.namedItem('title').focus()
}
let start
$('article').ontouchstart=e=>start=e.touches[0]
$('article').ontouchend=e=>{
 const end=e.changedTouches[0],dx=start.clientX-end.clientX
 if(view!==2&&Math.abs(dx)>52&&Math.abs(dx)>Math.abs(start.clientY-end.clientY)*1.6)jump(shift(day,Math.sign(dx)*(view?7:1)),view)
}
render(1)
enter(nav)
enter($('aside'),2)

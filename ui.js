const {useState,useRef,useLayoutEffect,useEffect}=React
const ns='localChatTabsUI', storeKey='local.chat-tabs.v1', header=36
const zh={enter:'分屏',exit:'返回原界面',add:'新建会话',right:'向右拆分',down:'向下拆分',close:'关闭标签',merge:'全部合并',zoom:'最大化 / 还原',pick:'打开会话',busy:'正在运行',pending:'等待操作',done:'有新回复',retry:'重试',failed:'无法加载会话',empty:'从侧栏选择会话',small:'面板空间不足',next:'切换面板',sidebar:'切换侧栏',resize:'调整面板大小',loading:'加载中…',blank:'新会话',remove:'收起空面板',createError:'新建会话失败',restore:'还原布局'}
const en={enter:'Split',exit:'Return to standard chat',add:'New chat',right:'Split right',down:'Split down',close:'Close tab',merge:'Merge all',zoom:'Maximize / restore',pick:'Open chat',busy:'Running',pending:'Action required',done:'New reply',retry:'Retry',failed:'Cannot open chat',empty:'Choose a chat in the sidebar',small:'Not enough space',next:'Next pane',sidebar:'Toggle sidebar',resize:'Resize pane',loading:'Loading…',blank:'New chat',remove:'Close empty pane',createError:'Cannot create chat',restore:'Restore layout'}
const paths={right:'M2 3h16v14H2z M10 3v14',down:'M2 3h16v14H2z M2 10h16',add:'M4 10h12M10 4v12',close:'M5 5l10 10M15 5L5 15',exit:'M9 3H3v14h6M7 10h11m-4-4 4 4-4 4',merge:'M2 4v12M18 4v12M3 10h5L5 7m3 3-3 3m12-3h-5l3-3m-3 3 3 3',pick:'M5 8l5 5 5-5',zoom:'M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5',sidebar:'M2 3h16v14H2z M7 3v14',next:'M3 6h11l-3-3m3 3-3 3M17 14H6l3 3m-3-3 3-3'}
function icon(k){return h('svg',{width:15,height:15,viewBox:'0 0 20 20',fill:'none',stroke:'currentColor',strokeWidth:1.5,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},h('path',{d:paths[k]}))}
function btn(title,fn,k,extra={}){return h('button',{type:'button',className:'ct-btn'+(k?'':' ct-text'),title,'aria-label':title,onClick:fn,...extra},k?icon(k):title)}
function saved(){try{return JSON.parse(localStorage.getItem(storeKey))}catch{return null}}
function save(s){try{localStorage.setItem(storeKey,JSON.stringify(s))}catch{}}
function apply(ctx){
 ctx.effect(()=>ctx.locale.register(ns,{zh,en}))
 const t=ctx.locale.bind(ns)
 let enabled=false,release,latest,dragged
 const Navigation=React.createContext(null)
 function Selection({sessionId}){
  const select=React.useContext(Navigation)
  useLayoutEffect(()=>{if(sessionId)select(sessionId)},[sessionId,select])
  return null
 }
 function enable(){
  if(enabled)return
  release=ctx.slots.inject('main',function*(){
   yield ctx.slots.register({name:'main',key:'conversation',priority:-12,locale:ns,children:{'chatTabs.selection':{kind:'single',scope:'session-maybe'},'chatTabs.body':{kind:'single',scope:'session'}}},Desk)
   yield ctx.slots.register({name:'chatTabs.selection'},Selection)
   yield ctx.slots.register({name:'chatTabs.body'},Chat)
  })
  enabled=true
 }
 function exit(){enabled=false;save({...latest,enabled:false});release?.()}
 function Entry(){return h(React.Fragment,null,h('style',null,css),h('button',{type:'button',className:'ct-enter',onClick:enable,title:t('enter')},icon('right'),t('enter')))}
 function Chat(p){
  const hero=p.useSession(s=>s.blank&&!s.running&&!s.promptAttempted)
  return p.renderFactorySlot('conversation.content',{variant:'embedded',hero,phase:hero?'hero':'active',onWorkspaceSelected:(wid,adopt)=>ctx.uiWorkspace.openWorkspace(wid,adopt)})
 }
 function Bound({id,p}){
  const [ref,setRef]=useState(null),[attempt,retry]=useState(0),[error,fail]=useState(false)
  useLayoutEffect(()=>{
   let live=true,r
   try{
    r=ctx.sessions.retain(id,{source:'chatTabs',facets:{conversation:true}})
    r.ready.then(()=>{if(live)setRef(r)},()=>{if(live)fail(true)})
   }catch{fail(true)}
   return ()=>{live=false;r?.release()}
  },[id,attempt])
  if(error)return h('div',{className:'ct-empty'},t('failed'),btn(t('retry'),()=>{setRef(null);fail(false);retry(x=>x+1)}))
  return ref?h(p.SessionProvider,{session:ref},p.renderSlot('chatTabs.body',{})):h('div',{className:'ct-empty'},t('loading'))
 }
 function Desk(p){
  const list=p.useSessions(s=>s),work=p.useWorkspaces(s=>s),status=p.useSessionStatus(s=>s)
  const root=useRef(null),[size,setSize]=useState([0,0]),[err,setErr]=useState(null)
  const [hint,preview]=useState(null)
  const [s,set]=useState(()=>{
   let v=latest||saved()
   try{if(!v?.tree||!leaves(v.tree).every(g=>Array.isArray(g.tabs)))v=initial()}catch{v=initial()}
   return v
  })
  const state=useRef(s),mounted=useRef(true),last=useRef(null)
  const groups=leaves(s.tree),focus=groups.find(g=>g.key===s.focus)||groups[0]
  const active=focus.current,ids=groups.flatMap(g=>g.tabs)
  const [width,height]=size,layout=boxes(s.tree,width,height),solo=!layout||s.zoom
  const {panes,bars}=solo?{panes:[{group:focus,left:0,top:0,width,height}],bars:[]}:layout
  function send(action,navigate=true){
   const v=change(state.current,action);state.current=v;set(v)
   latest={...v,enabled:true};save({...latest,zoom:false})
   const id=leaves(v.tree).find(g=>g.key===v.focus)?.current
   if(navigate&&id&&id!==last.current){last.current=id;ctx.uiWorkspace.openSession(id)}
  }
  useLayoutEffect(()=>{
   mounted.current=true
   const el=root.current
   const measure=()=>{const w=el.clientWidth,h=el.clientHeight;if(w&&h)setSize(old=>old[0]===w&&old[1]===h?old:[w,h])}
   measure()
   const ro=new ResizeObserver(measure);ro.observe(el)
   return ()=>{mounted.current=false;ro.disconnect()}
  },[])
  const follow=React.useCallback(id=>{
   if(id!==last.current){last.current=id;send({type:'open',id},false)}
  },[])
  useLayoutEffect(()=>{latest={...state.current,enabled:true};if(enabled)save({...latest,zoom:false})},[s])
  useEffect(()=>{
   if(list.phase!=='ready')return
   for(const id of ids)if(!list.byId[id]&&id!==last.current)send({type:'close',id},false)
  },[list.ids,list.phase])
  const label=id=>list.byId[id]?.title||(list.byId[id]?.blank?t('blank')+' · '+id.slice(-4):list.byId[id]?.displayTitle||id.slice(-6))
  async function create(g){
   const base=g.current||last.current
   const ws=work.items.find(w=>w.sessionIds.includes(base))
   setErr(null)
   try{
    const id=await ctx.sessions.create(ws?{workspaceId:ws.workspaceId}:{cwd:list.byId[base]?.cwd})
    if(mounted.current)send({type:'open',id,target:g.key})
   }catch{if(mounted.current)setErr(g.key)}
  }
  function nextGroup(g){return groups[(groups.indexOf(g)+1)%groups.length].key}
  function keys(e){
   if(e.isComposing||!e.altKey||!(e.metaKey||e.ctrlKey))return
   const i=focus.tabs.indexOf(active),key=e.code
   const cmd={KeyT:()=>create(focus),KeyW:()=>active&&send({type:'close',id:active}),ArrowRight:()=>cycle(1),ArrowLeft:()=>cycle(-1),KeyM:()=>send({type:'move',id:active,target:nextGroup(focus)}),KeyF:()=>send({type:'zoom'}),KeyJ:()=>send({type:'focus',target:nextGroup(focus)})}[key]
   function cycle(d){send({type:'open',id:focus.tabs[(i+d+focus.tabs.length)%focus.tabs.length]})}
   if(cmd){e.preventDefault();e.stopPropagation();cmd()}
  }
  function drop(e,g,before){
   if(!dragged)return
   e.preventDefault();e.stopPropagation();preview(null);send({type:'move',id:dragged,target:g.key,before});dragged=null
  }
  function dragPane(e,g,box,commit){
   if(!dragged||!box)return
   e.preventDefault();e.stopPropagation()
   const rect=e.currentTarget.getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height
   const side=Math.min(x,1-x),end=Math.min(y,1-y)
   let axis=null
   if(!solo||!s.tree.axis){
    if(side<.24&&side<=end&&box.width>=2*minW+gap)axis='x'
    else if(end<.24&&box.height>=2*minH+gap)axis='y'
   }
   const reverse=axis==='x'?x<.5:y<.5
   if(commit){
    send({type:axis?'split':'move',target:g.key,id:dragged,axis,reverse});preview(null);dragged=null
   }else preview({key:g.key,style:axis==='x'?{width:'50%',left:reverse?0:'50%'}:axis==='y'?{height:'50%',top:reverse?0:'50%'}:{}})
  }
  function tab(g,id){
   const st=status.get(id),flag=st?.pendingInteraction?'pending':st?.running?'busy':st?.completionUnread?'done':null
   const close=()=>send({type:'close',id}),select=()=>send({type:'open',id})
   return h('div',{className:'ct-tab',key:id,title:label(id),role:'tab',tabIndex:0,'aria-selected':id===g.current,draggable:true,
    onDragStart:e=>{dragged=id;e.dataTransfer.setData('application/x-chat-tab',id);e.dataTransfer.effectAllowed='move'},onDragEnd:()=>{dragged=null;preview(null)},
    onDrop:e=>drop(e,g,id),onClick:select,onAuxClick:e=>{if(e.button===1)close()},onKeyDown:e=>{if(e.target!==e.currentTarget)return;if(e.key==='Enter')select();if(e.key==='Delete')close()}},
    flag&&h('span',{className:'ct-status',title:t(flag),'aria-label':t(flag)},flag==='pending'?'!':flag==='busy'?'◌':'●'),h('span',{className:'ct-name'},label(id)),btn(t('close')+' · '+label(id),e=>{e.stopPropagation();close()},'close'))
  }
  function strip({group:g,left,top,width:w,height:hgt}){
   const action=(type,params={})=>send({type,target:g.key,...params})
   const split=(axis,k,ok)=>btn(t(k)+(ok?'':' · '+t('small')),()=>action('split',{axis}),k,{disabled:!ok})
   const can=!s.zoom&&(!s.tree.axis||!!layout)
   return h('div',{className:'ct-strip'+(g===focus?' ct-on':''),key:'s'+g.key,style:{left,top,width:w,height:header},
    onDoubleClick:e=>{if(!e.target.closest('button,select'))action('zoom')},onDragOver:e=>{if(dragged)e.preventDefault()},onDrop:e=>drop(e,g)},
    g===panes[0].group&&btn(t('sidebar'),()=>ctx.layout.toggleSidebar(),'sidebar'),
    h('div',{className:'ct-tabs',role:'tablist',onWheel:e=>{if(!e.deltaX)e.currentTarget.scrollLeft+=e.deltaY}},g.tabs.map(id=>tab(g,id))),
    h('div',{className:'ct-tools'},
     h('label',{className:'ct-select ct-btn',title:t('pick')},icon('pick'),h('select',{'aria-label':t('pick'),value:'',onChange:e=>action(!g.tabs.length&&ids.includes(e.target.value)?'move':'open',{id:e.target.value})},h('option',{value:'',disabled:true},t('pick')),list.ids.filter(id=>list.byId[id].origin!=='subagent').map(id=>h('option',{value:id,key:id},label(id))))),
     btn(t('add'),()=>create(g),'add'),split('x','right',can&&w>=2*minW+gap&&hgt>=minH),split('y','down',can&&hgt>=2*minH+gap&&w>=minW),
     s.tree.axis&&solo&&btn(t('next'),()=>send({type:'focus',target:nextGroup(g)}),'next'),
     s.tree.axis&&btn(t('zoom'),()=>action('zoom'),'zoom'),s.tree.axis&&btn(t('merge'),()=>action('merge'),'merge'),
     g===panes[0].group&&btn(t('exit'),exit,'exit')))
  }
  function divider(b){
   const resize=pos=>send({type:'resize',target:b.key,ratio:Math.min(b.hi,Math.max(b.lo,pos))/b.total},false)
   const coord=e=>b.row?e.clientX:e.clientY
   return h('div',{key:'b'+b.key,className:'ct-bar',role:'separator',tabIndex:0,'aria-label':t('resize'),'aria-orientation':b.row?'vertical':'horizontal','aria-valuenow':Math.round(100*b.pos/b.total),
    style:{left:b.left,top:b.top,width:b.width,height:b.height,cursor:b.row?'col-resize':'row-resize'},
    onPointerDown:e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.dataset.offset=coord(e)-b.pos},
    onPointerMove:e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))resize(coord(e)-Number(e.currentTarget.dataset.offset))},
    onDoubleClick:()=>resize(b.total/2),onKeyDown:e=>{if(e.key.startsWith('Arrow')){e.preventDefault();resize(b.pos+(['ArrowRight','ArrowDown'].includes(e.key)?16:-16))}}})
  }
  useLayoutEffect(()=>{root.current.querySelectorAll('.ct-tab[aria-selected=true]').forEach(el=>el.scrollIntoView({block:'nearest',inline:'nearest'}))},[active,groups.length])
  return h('div',{ref:root,className:'ct-work',onKeyDownCapture:keys},h('style',null,css),
   h(Navigation.Provider,{value:follow},p.renderSlot('chatTabs.selection',{})),panes.map(strip),bars.map(divider),
   groups.flatMap(g=>(g.tabs.length?g.tabs:[null]).map(id=>{
    const box=panes.find(b=>b.group===g),show=box&&(!id||id===g.current)
    const focusPane=()=>{if(g.key!==state.current.focus)send({type:'focus',target:g.key})}
    return h('div',{className:'ct-cell',key:id||'empty'+g.key,style:show?{left:box.left,top:box.top+header,width:box.width,height:Math.max(0,box.height-header)}:{display:'none'},onPointerDownCapture:focusPane,onFocusCapture:focusPane,
     onDragOverCapture:e=>dragPane(e,g,box,false),onDropCapture:e=>dragPane(e,g,box,true),onDragLeave:e=>{if(dragged&&!e.currentTarget.contains(e.relatedTarget))preview(null)}},
     hint?.key===g.key&&h('div',{className:'ct-preview',style:hint.style}),
     err===g.key&&h('div',{role:'alert',className:'ct-error'},t('createError'),btn(t('retry'),()=>create(g))),
     id?h(Bound,{id,p}):h('div',{className:'ct-empty'},t('empty'),btn(t('add'),()=>create(g)),s.tree.axis&&btn(t('remove'),()=>send({type:'dropGroup',target:g.key}))))
   })))
 }
 ctx.slots.inject('conversation.header.leading',()=>ctx.slots.register({name:'conversation.header.leading',locale:ns},Entry))
 if(saved()?.enabled){
  ctx.effect(()=>{
   const timer=setTimeout(()=>{try{enable()}catch(e){console.error('Chat tabs restore',e)}},250)
   return ()=>clearTimeout(timer)
  })
 }
}

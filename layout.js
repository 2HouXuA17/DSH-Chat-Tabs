const gap=5, minW=350, minH=285
const leaf=(key,tabs=[])=>({key,tabs,current:tabs[0]})
export const initial=()=>({tree:leaf(1),next:2,focus:1,zoom:false})
export const leaves=n=>n.axis?[...leaves(n.a),...leaves(n.b)]:[n]
export function minimum(n){
 if(!n.axis)return [minW,minH]
 const [w,h]=minimum(n.a),[x,y]=minimum(n.b)
 return n.axis==='x'?[w+x+gap,Math.max(h,y)]:[Math.max(w,x),h+y+gap]
}
export function boxes(tree,width,height){
 const [w,h]=minimum(tree)
 if(width<w||height<h)return null
 const panes=[],bars=[]
 function visit(n,left,top,width,height){
  if(!n.axis)return panes.push({group:n,left,top,width,height})
  const row=n.axis==='x',i=row?0:1,total=(row?width:height)-gap
  const lo=minimum(n.a)[i],hi=total-minimum(n.b)[i]
  const pos=Math.max(lo,Math.min(hi,Math.round(total*n.ratio)))
  bars.push({key:n.key,row,total,lo,hi,pos,left:left+(row?pos:0),top:top+(row?0:pos),width:row?gap:width,height:row?height:gap})
  visit(n.a,left,top,row?pos:width,row?height:pos)
  visit(n.b,left+(row?pos+gap:0),top+(row?0:pos+gap),row?total-pos:width,row?height:total-pos)
 }
 visit(tree,0,0,width,height)
 return {panes,bars}
}
function replace(n,key,value){
 if(n.key===key)return value
 if(!n.axis)return n
 const a=replace(n.a,key,value),b=replace(n.b,key,value)
 return !a?b:!b?a:{...n,a,b}
}
export function change(state,action){
 let {tree,next,focus,zoom}=state
 const {type,id,target,axis,before}=action
 const groups=leaves(tree),owner=groups.find(g=>g.tabs.includes(id))
 const dest=groups.find(g=>g.key===target)||groups.find(g=>g.key===focus)||groups[0]
 function remove(g){
  const tabs=g.tabs.filter(v=>v!==id)
  const current=g.current===id?tabs[Math.min(g.tabs.indexOf(id),tabs.length-1)]:g.current
  tree=replace(tree,g.key,tabs.length||!tree.axis?{...g,tabs,current}:null)
 }
 if(type==='open'||type==='move'){
  if(!id||type==='move'&&(!owner||id===before))return state
  const g=type==='open'&&owner?owner:dest
  if(owner&&owner!==g)remove(owner)
  const tabs=type==='move'?g.tabs.filter(t=>t!==id):[...g.tabs]
  if(!tabs.includes(id))tabs.splice(tabs.includes(before)?tabs.indexOf(before):tabs.length,0,id)
  tree=replace(tree,g.key,{...g,tabs,current:id});focus=g.key
 }else if(type==='split'){
  if(id&&(!owner||owner===dest&&dest.tabs.length===1))return state
  const moved=id?[id]:dest.tabs.length>1?[dest.current]:[]
  if(owner&&owner!==dest)remove(owner)
  const tabs=dest.tabs.filter(v=>!moved.includes(v))
  const a={...dest,tabs,current:tabs.includes(dest.current)?dest.current:tabs.at(-1)},b=leaf(next++,moved)
  tree=replace(tree,dest.key,{key:next++,axis,ratio:.5,a:action.reverse?b:a,b:action.reverse?a:b});focus=b.key;zoom=false
 }else if(type==='close'&&owner)remove(owner)
 else if(type==='dropGroup'&&!dest.tabs.length&&tree.axis)tree=replace(tree,dest.key,null)
 else if(type==='merge')tree={...dest,tabs:groups.flatMap(g=>g.tabs),current:dest.current||groups.find(g=>g.current)?.current},focus=dest.key
 else if(type==='resize'){
  const resize=n=>n.key===target?{...n,ratio:action.ratio}:n.axis?{...n,a:resize(n.a),b:resize(n.b)}:n
  tree=resize(tree)
 }else if(type==='focus'||type==='zoom'){focus=dest.key;if(type==='zoom')zoom=!zoom}
 const rest=leaves(tree)
 if(!rest.some(g=>g.key===focus))focus=rest[0].key
 return {tree,next,focus,zoom:!!tree.axis&&zoom}
}

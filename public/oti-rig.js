(() => {
  const root=document.querySelector("#publicView.landing-v2"),scene=root?.querySelector(".oti-world"),toggle=root?.querySelector("[data-oti-pause]");
  if(!scene)return;
  const character=scene.querySelector("[data-oti-greet]"),speech=scene.querySelector("[data-oti-speech]"),reduce=matchMedia("(prefers-reduced-motion: reduce)");
  const NS="http://www.w3.org/2000/svg",SIZE=1254,DURATION=16000;
  // Source-image coordinates: shoulder pivot, palm grip, and sleeve attachment.
  const geometry={left:{pivot:{x:287,y:779},tip:{x:199,y:835},joint:{x:325,y:805}},right:{pivot:{x:980,y:690},tip:{x:1056,y:556},joint:{x:943,y:681}}};
  const clips={left:"M109 766C125 746 163 745 186 752C203 707 241 697 269 716C298 733 312 773 307 810C337 841 330 884 306 909C282 937 238 946 200 937C151 927 127 897 130 857C104 844 102 813 109 766Z",right:"M959 541C953 513 972 488 1000 499C1022 456 1065 453 1100 472C1158 498 1156 540 1137 588C1115 642 1064 700 1006 735C976 749 942 721 938 687C928 660 946 620 952 586Z"};
  let paused=reduce.matches,sceneVisible=false,scenePlayers=[],greetingPlayers=[],greetingGeneration=0,greetingActive=false,rig,resizeFrame;
  const services=[];
  const svg=(tag,attributes={})=>{const node=document.createElementNS(NS,tag);for(const[key,value]of Object.entries(attributes))node.setAttribute(key,value);return node;};
  const rotate=(point,angle)=>{const rad=angle*Math.PI/180;return{x:point.x*Math.cos(rad)-point.y*Math.sin(rad),y:point.x*Math.sin(rad)+point.y*Math.cos(rad)};};
  function sleevePath(side,end){const start=geometry[side].joint,curve={x:(start.x+end.x)/2+(side==="left"?-65:65),y:(start.y+end.y)/2+30};return`M${start.x} ${start.y}Q${curve.x} ${curve.y} ${end.x} ${end.y}`;}
  function armFrame(side,offset,angle=0,target=null,layout=null){
    const{pivot,tip}=geometry[side],vector=rotate({x:tip.x-pivot.x,y:tip.y-pivot.y},angle);
    let tx=0,ty=0;
    // Solve the hand translation from the card's grip point instead of guessing a matching path.
    if(target){tx=target.x-layout.x-(pivot.x+vector.x)*layout.scale;ty=target.y-layout.y-(pivot.y+vector.y)*layout.scale;}
    const scale=layout?.scale||1,end={x:pivot.x+vector.x+tx/scale,y:pivot.y+vector.y+ty/scale};
    return{offset,transform:`translate(${tx}px,${ty}px) rotate(${angle}deg)`,d:`path('${sleevePath(side,end)}')`};
  }
  function animate(element,frames,options={}){const player=element.animate(frames,{duration:DURATION,iterations:Infinity,easing:"linear",...options});player.pause();return player;}
  function motionAllowed(){return!paused&&!reduce.matches&&!document.hidden&&!root.hidden;}
  function playback(players,allowed){for(const player of players){if(allowed&&player.playState!=="running")player.play();else if(!allowed&&player.playState==="running")player.pause();}}
  function sync(){
    const allowed=motionAllowed();root.classList.toggle("oti-motion-paused",!allowed);if(toggle){toggle.setAttribute("aria-pressed",String(paused||reduce.matches));toggle.textContent=paused||reduce.matches?"움직임 켜기":"움직임 멈추기";}
    playback(scenePlayers,allowed&&sceneVisible&&!greetingActive);playback(greetingPlayers,allowed&&sceneVisible);for(const service of services)playback(service.players,allowed&&service.visible);
  }
  async function createRig(container,index){
    const original=container.querySelector("img"),layer=document.createElement("span"),body=new Image();layer.className="oti-rig";layer.setAttribute("aria-hidden","true");
    body.className="oti-rig-body";body.alt="";body.src="./oti-body-v2.png";body.width=SIZE;body.height=SIZE;body.decoding="async";
    try{await Promise.all([body.decode(),original.decode()]);}catch{return null;}
    const sleeves=svg("svg",{viewBox:`0 0 ${SIZE} ${SIZE}`,class:"oti-sleeves"}),arms={},paths={};
    for(const side of["left","right"]){
      const path=svg("path",{d:sleevePath(side,geometry[side].tip),class:`oti-sleeve oti-sleeve-${side}`});paths[side]=path;sleeves.append(path);
      const hand=svg("svg",{viewBox:`0 0 ${SIZE} ${SIZE}`,class:`oti-hand oti-hand-${side}`}),defs=svg("defs"),clip=svg("clipPath",{id:`oti-hand-${index}-${side}`});
      clip.append(svg("path",{d:clips[side]}));defs.append(clip);hand.append(defs,svg("image",{href:"./oti-guide-v1.png",width:SIZE,height:SIZE,"clip-path":`url(#oti-hand-${index}-${side})`}));
      hand.style.transformOrigin=`${geometry[side].pivot.x/SIZE*100}% ${geometry[side].pivot.y/SIZE*100}%`;arms[side]=hand;
    }
    layer.append(sleeves,body,arms.left,arms.right);container.append(layer);container.classList.add("has-rig");return{layer,body,arms,paths};
  }
  function cancelGreeting(){greetingGeneration++;for(const player of greetingPlayers)player.cancel();greetingPlayers=[];greetingActive=false;}
  function buildScene(){
    if(!rig||!scene.clientWidth||!character.clientWidth)return;
    const time=scenePlayers[0]?.currentTime??(reduce.matches?DURATION*.93:0);cancelGreeting();for(const player of scenePlayers)player.cancel();scenePlayers=[];
    const rect=character.getBoundingClientRect(),world=scene.getBoundingClientRect(),layout={x:rect.left-world.left,y:rect.top-world.top,scale:rect.width/SIZE};
    const ids=["search","ads","content"],timings=[{grip:.25,lift:.31,place:.42},{grip:.53,lift:.58,place:.66},{grip:.73,lift:.78,place:.85}],cards=[];
    ids.forEach((id,index)=>{
      const element=scene.querySelector(`.oti-data-${id}`),start={x:element.offsetLeft,y:element.offsetTop,angle:[-9,9,-5][index]},width=element.offsetWidth,height=element.offsetHeight,center=scene.clientWidth*(scene.clientWidth<440?.24:.39);
      const dock={x:center-width/2+index*8,y:scene.clientHeight-height-42+index*7,angle:[-5,0,4][index]},lift={x:start.x+(index===1?-9:5),y:start.y-18,angle:[-3,3,0][index]},timing=timings[index];
      // Lower cards beside the character before moving across the desk, keeping the face clear.
      const carry={x:start.x+(index===1?5:-5),y:dock.y-14,angle:[-4,2,1][index]},carryAt=timing.lift+(timing.place-timing.lift)*.55;
      const frame=(pose,offset)=>({offset,transform:`translate(${pose.x-start.x}px,${pose.y-start.y}px) rotate(${pose.angle}deg)`,easing:"cubic-bezier(.45,0,.2,1)"});
      scenePlayers.push(animate(element,[frame(start,0),frame(start,timing.grip),frame(lift,timing.lift),frame(carry,carryAt),frame(dock,timing.place),frame(dock,.94),frame(start,1)]));cards.push({element,start,dock,lift,carry,carryAt,width,height,...timing});
    });
    const grip=(card,pose,side)=>{const point=rotate({x:(card.width/2+7)*(side==="left"?1:-1),y:9},pose.angle);return{x:pose.x+card.width/2+point.x,y:pose.y+card.height/2+point.y};};
    const tracks={left:[armFrame("left",0),armFrame("left",.18)],right:[armFrame("right",0),...[[.025,-18],[.045,23],[.065,-22],[.085,21],[.105,-17],[.13,0],[.20,0]].map(([offset,angle])=>armFrame("right",offset,angle))]};
    cards.forEach((card,index)=>{
      const side=index===1?"right":"left",angle=side==="left"?-14:12,hand=tracks[side],start=grip(card,card.start,side),lift=grip(card,card.lift,side),carry=grip(card,card.carry,side),dock=grip(card,card.dock,side);
      hand.push(armFrame(side,card.grip-.065,0),armFrame(side,card.grip,angle,start,layout),armFrame(side,card.lift,angle,lift,layout),armFrame(side,card.carryAt,angle,carry,layout),armFrame(side,card.place,angle,dock,layout),armFrame(side,card.place+.025,angle,{x:dock.x+(side==="left"?14:-14),y:dock.y+10},layout),armFrame(side,card.place+.065,0));
    });
    for(const side of["left","right"]){
      const frames=tracks[side].concat(armFrame(side,1)).sort((a,b)=>a.offset-b.offset);
      scenePlayers.push(animate(rig.arms[side],frames.map(({offset,transform})=>({offset,transform,easing:"cubic-bezier(.45,0,.2,1)"}))));scenePlayers.push(animate(rig.paths[side],frames.map(({offset,d})=>({offset,d,easing:"cubic-bezier(.45,0,.2,1)"}))));
    }
    scenePlayers.push(animate(rig.body,[{offset:0,transform:"rotate(0deg) scale(1)"},{offset:.18,transform:"rotate(0deg) scale(1)"},{offset:.25,transform:"rotate(-2deg) scale(1.015,.985)"},{offset:.42,transform:"rotate(1deg) scale(1)"},{offset:.53,transform:"rotate(2deg) scale(1.015,.985)"},{offset:.66,transform:"rotate(0deg) scale(1)"},{offset:.73,transform:"rotate(-1deg) scale(1.01,.99)"},{offset:.85,transform:"rotate(0deg) scale(1)"},{offset:1,transform:"rotate(0deg) scale(1)"}]));
    scenePlayers.push(animate(scene.querySelector(".oti-insight"),[{offset:0,opacity:.45,transform:"translateY(7px)"},{offset:.72,opacity:.45,transform:"translateY(7px)"},{offset:.87,opacity:1,transform:"translateY(0)"},{offset:.95,opacity:1,transform:"translateY(0)"},{offset:1,opacity:.45,transform:"translateY(7px)"}]));
    for(const player of scenePlayers)player.currentTime=time%DURATION;scene.classList.add("has-rig");scene.dataset.rigReady="true";sync();
  }
  async function greet(){
    speech.textContent="우리 브랜드부터 알려주세요!";if(!rig||!motionAllowed()||!sceneVisible)return;
    const progress=(scenePlayers[0]?.currentTime||0)%DURATION/DURATION,side=progress>.45&&progress<.73?"left":"right";
    cancelGreeting();greetingActive=true;const generation=greetingGeneration,hand=rig.arms[side],base=new DOMMatrix(getComputedStyle(hand).transform),{tip,pivot}=geometry[side],scale=character.clientWidth/SIZE;
    const poses=[[0,0],[.15,-22],[.3,25],[.46,-25],[.62,22],[.8,-15],[1,0]].map(([offset,angle])=>{const matrix=base.rotate(angle),point=matrix.transformPoint({x:(tip.x-pivot.x)*scale,y:(tip.y-pivot.y)*scale});return{offset,transform:matrix.toString(),d:`path('${sleevePath(side,{x:pivot.x+point.x/scale,y:pivot.y+point.y/scale})}')`};});
    greetingPlayers=[animate(hand,poses.map(({offset,transform})=>({offset,transform})),{duration:1450,iterations:1,easing:"ease-in-out"}),animate(rig.paths[side],poses.map(({offset,d})=>({offset,d})),{duration:1450,iterations:1,easing:"ease-in-out"})];sync();
    try{await greetingPlayers[0].finished;}catch{return;}if(generation!==greetingGeneration)return;cancelGreeting();speech.textContent="반가워요! 저는 오티예요.";sync();
  }
  toggle?.addEventListener("click",()=>{paused=!paused;sync();});character.addEventListener("click",greet);
  reduce.addEventListener("change",event=>{paused=event.matches;cancelGreeting();if(event.matches)for(const player of scenePlayers)player.currentTime=DURATION*.93;sync();});
  document.addEventListener("visibilitychange",sync);new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:["hidden"]});
  const observer=new IntersectionObserver(entries=>{for(const entry of entries){entry.target.classList.toggle("is-outside",!entry.isIntersecting);if(entry.target===scene)sceneVisible=entry.isIntersecting;else{const service=services.find(item=>item.element===entry.target);if(service)service.visible=entry.isIntersecting;}}sync();},{threshold:.05});observer.observe(scene);
  const resize=new ResizeObserver(()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(buildScene);});resize.observe(scene);resize.observe(character);
  (async()=>{
    rig=await createRig(character,0);if(rig)buildScene();let index=1;
    for(const element of root.querySelectorAll(".oti-service-actor")){
      const part=await createRig(element,index++);if(!part)continue;
      const frames=[[0,0],[.1,0],[.16,-18],[.22,20],[.28,-20],[.34,18],[.42,0],[1,0]].map(([offset,angle])=>armFrame("right",offset,angle));
      const players=[animate(part.arms.right,frames.map(({offset,transform})=>({offset,transform})),{duration:6500,easing:"ease-in-out"}),animate(part.paths.right,frames.map(({offset,d})=>({offset,d})),{duration:6500,easing:"ease-in-out"})];services.push({element,players,visible:false});observer.observe(element);sync();
    }
  })();
  window.addEventListener("pagehide",()=>{cancelAnimationFrame(resizeFrame);playback(scenePlayers,false);playback(greetingPlayers,false);services.forEach(item=>playback(item.players,false));});window.addEventListener("pageshow",sync);sync();
})();

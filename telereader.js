/* ---------- TeleOp code reader ----------
   Reads a team's TeleOp OpMode (plus any helper files uploaded with it) and works out what each gamepad
   button and stick does, so the robot card's button menus can be filled in from the real code.
   It reads the code; it does not run it. Every result carries the file and line it came from. */
const TR_BTN={a:'cross',cross:'cross',b:'circle',circle:'circle',x:'square',square:'square',y:'triangle',triangle:'triangle',
  leftbumper:'l1',rightbumper:'r1',lefttrigger:'l2',righttrigger:'r2',dpadup:'up',dpaddown:'down',dpadleft:'left',dpadright:'right',
  leftstickbutton:'l3',rightstickbutton:'r3',back:'create',share:'create',create:'create',start:'options',options:'options',touchpad:'touchpad',guide:'ps',ps:'ps'};
const TR_STICK={leftstickx:'lx',leftsticky:'ly',rightstickx:'rx',rightsticky:'ry',getleftx:'lx',getlefty:'ly',getrightx:'rx',getrighty:'ry'};
function trStrip(src){let o='',i=0;const n=src.length;
  while(i<n){const c=src[i],d=src[i+1];
    if(c==='/'&&d==='/'){while(i<n&&src[i]!=='\n'){o+=' ';i++;}continue;}
    if(c==='/'&&d==='*'){while(i<n&&!(src[i]==='*'&&src[i+1]==='/')){o+=src[i]==='\n'?'\n':' ';i++;}o+='  ';i+=2;continue;}
    if(c==='"'||c==="'"){const q=c;o+=c;i++;while(i<n&&src[i]!==q){if(src[i]==='\\'){o+=src[i]+(src[i+1]||'');i+=2;continue;}if(src[i]==='\n')break;o+=src[i];i++;}if(i<n){o+=src[i];i++;}continue;}
    o+=c;i++;}
  return o;}
function trMatch(s,i){const open=s[i],close={'(':')','{':'}','[':']'}[open];let d=0;
  for(let k=i;k<s.length;k++){const c=s[k];if(c==='"'||c==="'"){const q=c;k++;while(k<s.length&&s[k]!==q){if(s[k]==='\\')k++;k++;}continue;}
    if(c===open)d++;else if(c===close){d--;if(d===0)return k;}}
  return s.length-1;}
function trSkipWs(s,i){while(i<s.length&&/\s/.test(s[i]))i++;return i;}
/* one statement or block starting at i: returns [start,end] (end exclusive) */
function trStmt(s,i){i=trSkipWs(s,i);if(s[i]==='{'){const e=trMatch(s,i);return[i,e+1];}
  if(/^if\b/.test(s.slice(i,i+3))){const p=s.indexOf('(',i);const e=trMatch(s,p);let r=trStmt(s,e+1);const j=trSkipWs(s,r[1]);if(/^else\b/.test(s.slice(j,j+5)))r=trStmt(s,j+4);return[i,r[1]];}
  let d=0;for(let k=i;k<s.length;k++){const c=s[k];if(c==='"'||c==="'"){const q=c;k++;while(k<s.length&&s[k]!==q){if(s[k]==='\\')k++;k++;}continue;}
    if('({['.includes(c))d++;else if(')}]'.includes(c))d--;else if(c===';'&&d<=0)return[i,k+1];}
  return[i,s.length];}

function splitTop(t){const o=[];let d=0,st=0;for(let k=0;k<=t.length;k++){const c=t[k];if(k===t.length||(c===','&&d===0)){o.push(t.slice(st,k));st=k+1;}else if('([{'.includes(c||''))d++;else if(')]}'.includes(c||''))d--;}return o;}
function readTeleOp(files){
  const out={driver:{sticks:'none',map:{}},operator:{sticks:'none',map:{}},rows:[],notes:[],settings:{},used:{driver:false,operator:false},opmode:null};
  const F=files.map(f=>({name:f.name,src:f.text,clean:trStrip(f.text)}));
  const lineOf=(f,idx)=>f.src.slice(0,idx).split('\n').length;
  const note=(msg,f,idx)=>{if(!out.notes.some(n=>n.msg===msg))out.notes.push({msg,where:f?f.name+':'+lineOf(f,idx):''});};
  /* constants */
  const env={};for(const f of F){const re=/\b(?:double|float|int|long)\s+([A-Za-z_]\w*\s*=[^;]+);/g;let m;
    while((m=re.exec(f.clean)))for(const part of splitTop(m[1])){const q=/^\s*([A-Za-z_]\w*)\s*=\s*([\s\S]+)$/.exec(part);if(!q)continue;
      try{const v=BB.evaluate(q[2].trim().replace(/(\d)[fFdD]\b/g,'$1'),env);if(typeof v==='number'&&isFinite(v)&&env[q[1]]===undefined)env[q[1]]=v;}catch(e){}}}
  const num=x=>{x=String(x||'').trim().replace(/(\d)[fFdD]$/,'$1');if(/^\(?\s*-?[\d.]+\s*\)?$/.test(x))return parseFloat(x.replace(/[()]/g,''));try{const v=BB.evaluate(x,env);return typeof v==='number'&&isFinite(v)?v:NaN;}catch(e){return NaN;}};
  /* hardware and helper objects */
  const dev={};   // var -> {cls, hw}
  const objCls={};const classes={};const methods={};   // methods['Cls.name'] = {f, body, start}
  for(const f of F){let m;const c=f.clean;
    const reD=/\b(DcMotorEx|DcMotor|DcMotorSimple|Servo|ServoImplEx|CRServo|CRServoImplEx|IMU|BNO055IMU|GoBildaPinpointDriver|SparkFunOTOS|Limelight3A)\s+([A-Za-z_]\w*)\s*(?=[;=,)])/g;
    while((m=reD.exec(c)))dev[m[2]]=dev[m[2]]||{cls:m[1],hw:m[2]};
    const reG=/\b([A-Za-z_]\w*)\s*=\s*(?:\(\s*\w+\s*\)\s*)?hardwareMap\s*\.\s*(?:get\s*\(\s*(\w+)\s*\.\s*class\s*,\s*([^)]+)\)|(\w+)\s*\.\s*get\s*\(\s*([^)]+)\))/g;
    while((m=reG.exec(c))){const cls=m[2]||({dcMotor:'DcMotor',servo:'Servo',crservo:'CRServo'}[m[4]]||m[4]);const nm=(m[3]||m[5]||'').trim().replace(/^"|"$/g,'');dev[m[1]]={cls,hw:nm||m[1]};}
    const reC=/\bclass\s+([A-Za-z_]\w*)[^{]*\{/g;while((m=reC.exec(c))){const e=trMatch(c,m.index+m[0].length-1);classes[m[1]]={f,start:m.index,end:e};}}
  for(const f of F){const c=f.clean;let m;
    const reM=/(?:\b(?:public|private|protected|static|final|synchronized)\s+)*\b(void|boolean|int|double|float|long|[A-Z]\w*)\s+([A-Za-z_]\w*)\s*\(([^()]*)\)\s*(?:throws\s+[\w.,\s]+)?\{/g;
    while((m=reM.exec(c))){if(/^(if|for|while|switch|catch|new|return|else)$/.test(m[2])||/^(if|for|while|switch|catch|new|return|else)$/.test(m[1]))continue;
      const b=m.index+m[0].length-1,e=trMatch(c,b);const cls=Object.entries(classes).find(([k,v])=>v.f===f&&v.start<m.index&&v.end>m.index);
      const rec={f,start:b+1,end:e,name:m[2],cls:cls?cls[0]:'',params:m[3].split(',').map(x=>x.trim().split(/\s+/).pop()).filter(Boolean)};methods[(rec.cls||'')+'.'+m[2]]=rec;if(!methods['.'+m[2]])methods['.'+m[2]]=rec;}
    for(const k of Object.keys(classes)){const re=new RegExp('\\b'+k+'\\s+([A-Za-z_]\\w*)\\s*(?=[;=,)])','g');while((m=re.exec(c)))objCls[m[1]]=k;}}
  /* gamepad aliases */
  const pad={};for(const f of F){let m;const re=/\b(?:GamepadEx|Gamepad)\s+([A-Za-z_]\w*)\s*=\s*(?:new\s+GamepadEx\s*\(\s*)?(gamepad[12])\b/g;while((m=re.exec(f.clean)))pad[m[1]]=m[2]==='gamepad1'?'driver':'operator';}
  const padOf=name=>{if(pad[name])return pad[name];const m=/[Gg]amepad\s*([12])$|^(?:gp|g|pad)([12])$/.exec(name);if(m)return(m[1]||m[2])==='1'?'driver':'operator';
    if(/^(driver|drive|driverOp|driverPad)$/i.test(name))return'driver';if(/^(operator|op|operatorPad|toolOp|gunner)$/i.test(name))return'operator';return null;};
  /* find every button / stick reference in a piece of code */
  function refs(t){const R=[];let m;
    const re=/\b([A-Za-z_]\w*)\s*\.\s*([A-Za-z_]\w*)(\s*\()?/g;
    while((m=re.exec(t))){const who=padOf(m[1]);if(!who)continue;let f=m[2];const call=!!m[3];let edge=/^(previous|prev|last|old)/i.test(m[1]);
      if(call&&/^(getButton|wasJustPressed|wasJustReleased|isDown|getTrigger|getGamepadButton|stateJustChanged)$/.test(f)){const a=/GamepadKeys\s*\.\s*(?:Button|Trigger)\s*\.\s*(\w+)/.exec(t.slice(m.index,m.index+120));if(!a)continue;
        const b=TR_BTN[a[1].toLowerCase().replace(/_/g,'').replace(/^(lefttrigger|righttrigger)$/,x=>x)];if(b)R.push({who,b,edge:/^was|stateJust/.test(f),idx:m.index,len:m[0].length});continue;}
      let low=f.toLowerCase().replace(/_/g,'');const w=/^(\w+?)(waspressed|wasreleased)$/.exec(low);if(w){low=w[1];edge=true;}
      if(TR_BTN[low])R.push({who,b:TR_BTN[low],edge,prev:/^(previous|prev|last|old)/i.test(m[1]),idx:m.index,len:m[0].length});
      else if(TR_STICK[low])R.push({who,stick:TR_STICK[low],idx:m.index,len:m[0].length});}
    return R;}
  /* what kind of mechanism a name is */
  const roleOf=name=>{const d=dev[name];const n=((d?d.hw:'')+' '+name+' '+(objCls[name]||'')).toLowerCase();
    if(/limelight|camera|vision/.test(n))return'vision';
    if(/\bimu\b|imu|gyro|pinpoint|odo|otos|navx/.test(n))return'imu';
    if(/turret|swivel|yaw/.test(n))return'turret';
    if(/fly|shoot|launch|cannon/.test(n))return/feed|kick|push|index/.test(n)?'feeder':'fly';
    if(/feed|kick|pusher|indexer|trigger|loader/.test(n))return'feeder';
    if(/intake|roller|collect|sweep|brush|channel|conveyor|transfer|belt|uptake|tunnel/.test(n))return'intake';
    if(/flower|\bbar\b|bar$|^bar|wiper|gate|lever|flap|paddle/.test(n))return'bar';
    if(/hood|pitch|angle/.test(n))return'hood';
    if(/front|back|rear|^(fl|fr|bl|br|lf|rf|lb|rb|lr|rr)\b|drive|follower|mecanum|chassis|wheel/.test(n))return'drive';
    return null;};
  /* actions in a block of code (nested button ifs removed first) */
  function actsIn(f,a,b,depth,seen){const t=f.clean.slice(a,b);const acts=[];let m;
    const at=k=>a+k;
    {const re=/\b([A-Za-z_]\w*)\s*=\s*!\s*\1\b/g;while((m=re.exec(t)))acts.push({kind:'flip',v:m[1],idx:at(m.index)});}
    {const re=/\b([A-Za-z_]\w*)\s*=\s*(true|false)\s*;/g;while((m=re.exec(t)))acts.push({kind:'set',v:m[1],val:m[2]==='true',idx:at(m.index)});}
    {const re=/\b([A-Za-z_]\w*(?:slow|speed|scale|mult|multiplier|power|precision|max)\w*|(?:slow|speed|scale|mult|drive)\w*)\s*=\s*([-\d.]+[fFdD]?|[A-Z_][A-Z0-9_]*)\s*;/gi;while((m=re.exec(t))){const v=num(m[2]);if(isFinite(v)&&v>0&&v<=1.5)acts.push({kind:'slow',v,name:m[1],idx:at(m.index)});}}
    const re=/(?:\b([A-Za-z_][\w]*(?:\s*\.\s*[A-Za-z_]\w*)*)\s*\.\s*)?\b([A-Za-z_]\w*)\s*\(/g;
    while((m=re.exec(t))){const recvFull=(m[1]||'').replace(/\s+/g,'');const meth=m[2];if(/^(if|for|while|switch|return|new|catch|sleep|telemetry|Math|String|Range|abs|max|min|signum|addData|update|equals)$/.test(meth))continue;
      if(/telemetry|Math|Range|String|System/.test(recvFull))continue;
      const pIdx=m.index+m[0].length-1;const e=trMatch(t,pIdx);const args=t.slice(pIdx+1,e);const recv=recvFull.split('.').pop();
      const r=recv?roleOf(recv):null;const lm=meth.toLowerCase();const idx=at(m.index);
      const p=num(args.split(',')[0]);const argRefs=refs(args);
      if(r&&dev[recv]&&/^(setPower|setVelocity|set)$/.test(meth)){const v=isFinite(p)?(p===0?'off':p>0?'on':'rev'):'on';acts.push({kind:'dev',r,v,analog:argRefs,args,idx,meth});continue;}
      if(r&&dev[recv]&&meth==='setPosition'){acts.push({kind:'pos',r,p,args,analog:argRefs,idx,recv});continue;}
      if(r==='imu'&&/reset|recalibrate/.test(lm)){acts.push({kind:'act',a:'resetHeading',idx});continue;}
      if(/^(resetyaw|resetheading|resetimu|resetposandimu|zeroheading|resetgyro|resetfieldcentric)$/.test(lm)){acts.push({kind:'act',a:'resetHeading',idx});continue;}
      // helper objects and methods: by name first, then look inside
      const key=(objCls[recv]||'')+'.'+meth;const nm=(recv+'.'+meth).toLowerCase();const cls=classifyAct(nm,r);
      if(cls){acts.push(Object.assign({idx},cls));continue;}
      const mm=methods[key]||(!recv?methods['.'+meth]:null);
      if(mm&&depth<3&&!seen.has(mm)){seen.add(mm);const inner=actsIn(mm.f,mm.start,mm.end,depth+1,seen);seen.delete(mm);const callArgs=args.trim()?splitTop(args):[];
        for(const x of inner){x.via=(recv?recv+'.':'')+meth+'('+args.trim()+')';x.idx=idx;x.f=f;
          if(x.args!=null&&mm.params.length){let t2=x.args;mm.params.forEach((pn,k)=>{if(callArgs[k]!=null)t2=t2.replace(new RegExp('\\b'+pn+'\\b','g'),callArgs[k].trim());});if(t2!==x.args){x.args=t2;x.p=num(t2.split(',')[0]);}}}
        acts.push(...inner);}}
    for(const x of acts)if(!x.f)x.f=f;
    return acts;}
  function classifyAct(nm,r){const[recv,meth]=nm.split('.').length>1?[nm.slice(0,nm.lastIndexOf('.')),nm.slice(nm.lastIndexOf('.')+1)]:['',nm];const who=recv+' '+(r||'');
    if(/shoot|launch|fire|volley|score|throw/.test(meth)&&!/stop|cancel/.test(meth))return{kind:'act',a:'launch'};
    if(/(fly|shoot|launch)/.test(who)){if(/toggle/.test(meth))return{kind:'act',a:'flyToggle'};if(/^(spinup|spin|rev|on|start|ready|arm|run|enable|warm)/.test(meth))return{kind:'act',a:'flyOn'};if(/^(stop|off|idle|disable|spindown)/.test(meth))return{kind:'act',a:'flyOff'};}
    if(/^(spinup|revup|flywheelon|startflywheel|startshooter)$/.test(meth))return{kind:'act',a:'flyOn'};
    if(/intake|roller|collect|channel|transfer/.test(who)||/^intake/.test(meth)){if(/toggle/.test(meth))return{kind:'act',a:'intakeToggle'};if(/(reverse|out|eject|spit|purge)/.test(meth))return{kind:'act',a:'intakeReverse'};
      if(/(off|stop|halt|disable|idle)/.test(meth))return{kind:'act',a:'intakeOff'};if(/^(on|start|run|in|intake|collect|enable|go)/.test(meth))return{kind:'act',a:'intakeOn'};}
    if(/turret/.test(who)||/^turret/.test(meth)){if(/left/.test(meth))return{kind:'act',a:'turretLeft'};if(/right/.test(meth))return{kind:'act',a:'turretRight'};if(/center|centre|home|forward|front|zero|straight|reset|mid/.test(meth))return{kind:'act',a:'turretCenter'};
      if(/aim|track|auto|lock|target/.test(meth))return{kind:'aim'};}
    if(/flower|bar|wiper|gate/.test(who)){if(/toggle/.test(meth))return{kind:'act',a:'barToggle'};if(/down|lower|deploy|drop|out/.test(meth))return{kind:'act',a:'barDown'};if(/up|raise|stow|lift|retract|in$/.test(meth))return{kind:'act',a:'barUp'};}
    if(/^(lowerbar|barDown|deploybar)$/i.test(meth))return{kind:'act',a:'barDown'};if(/^(raisebar|barup|stowbar)$/i.test(meth))return{kind:'act',a:'barUp'};
    if(/slow/.test(meth))return{kind:'act',a:/toggle/.test(meth)?'slowToggle':'slowHold'};
    return null;}

  /* ---- walk every if-chain whose condition reads a button ---- */
  const found=[];   // {who,b,a,f,idx,how}
  const add=(who,b,a,f,idx,how)=>{if(!b||b==='ps'||!a)return;if(found.some(x=>x.who===who&&x.b===b&&x.a===a))return;found.push({who,b,a,f,idx,how});};
  const turretPos=[];const barPos=[];
  for(const f of F){const c=f.clean;const reIf=/\bif\s*\(/g;let m;
    while((m=reIf.exec(c))){const before=c.slice(Math.max(0,m.index-8),m.index);if(/else\s*$/.test(before))continue;   // handled as part of its chain
      const chain=[];let k=m.index,fin=null;
      while(true){const p=c.indexOf('(',k);const pe=trMatch(c,p);const cond=c.slice(p+1,pe);const st=trStmt(c,pe+1);chain.push({cond,a:st[0],b:st[1],condIdx:p});
        const j=trSkipWs(c,st[1]);if(/^else\b/.test(c.slice(j,j+5))){const j2=trSkipWs(c,j+4);if(/^if\b/.test(c.slice(j2,j2+3))){k=j2;continue;}const fs=trStmt(c,j+4);fin={a:fs[0],b:fs[1]};}
        break;}
      const btnChain=chain.some(x=>refs(x.cond).some(r=>r.b));if(!btnChain)continue;
      const blank=(a,b)=>{let t=c.slice(a,b);const reI=/\bif\s*\(/g;let q;const cut=[];while((q=reI.exec(t))){const p=t.indexOf('(',q.index);const pe=trMatch(t,p);if(refs(t.slice(p+1,pe)).some(r=>r.b)){const st=trStmt(t,q.index);cut.push(st);reI.lastIndex=st[1];}}
        return{acts:(()=>{let A=[];let s0=0;for(const[x0,x1]of cut){A=A.concat(actsIn(f,a+s0,a+x0,0,new Set()));s0=x1;}return A.concat(actsIn(f,a+s0,b,0,new Set()));})()};};
      const finActs=fin?blank(fin.a,fin.b).acts:[];
      for(const br of chain){const rs=refs(br.cond).filter(r=>r.b);
        const pos=rs.filter(r=>{const pre=br.cond.slice(0,r.idx).replace(/\s+$/,'');return!pre.endsWith('!');});if(!pos.length)continue;
        const R=pos[0];const edge=pos.some(r=>r.edge)||rs.some(r=>r.prev)||/!\s*(?:last|prev|previous|old|was)\w*/i.test(br.cond)||/!\s*\w*(?:Pressed|Last|Prev|Old|Held|Down)\b/.test(br.cond);
        if(pos.length>1&&pos[1].b!==R.b)note('A button combination ('+pos.map(r=>r.b).join(' + ')+') is mapped to its first button only.',f,br.condIdx);
        const acts=blank(br.a,br.b).acts;const offElse=x=>finActs.some(y=>y.kind===x.kind&&y.r===x.r&&(y.v==='off'||y.kind==='pos'||y.kind==='slow'));
        let posDone={};
        for(const x of acts){const how=(edge?'when pressed':'while held')+(x.via?' – via '+x.via:'');
          if(x.kind==='pos'){if(posDone[x.r])continue;posDone[x.r]=1;if(/\?/.test(x.args)){if(x.r==='bar')add(R.who,R.b,'barToggle',x.f,x.idx,how);continue;}}
          if(x.kind==='act'){add(R.who,R.b,x.a,x.f,x.idx,how);continue;}
          if(x.kind==='aim'){out.settings.turretAim='auto';add(R.who,R.b,'turretCenter',x.f,x.idx,how+' (aims with the camera – set as auto-aim)');continue;}
          if(x.kind==='flip'){for(const u of usesOf(x.v))add(R.who,R.b,u.a,u.f,u.idx,'toggles '+x.v+(u.how?' – '+u.how:''));if(/slow|precision|fine/i.test(x.v))add(R.who,R.b,'slowToggle',x.f,x.idx,'toggles '+x.v);
            if(/field|centric|robotcentric/i.test(x.v))add(R.who,R.b,'fieldToggle',x.f,x.idx,'toggles '+x.v);continue;}
          if(x.kind==='set'){for(const u of usesOf(x.v,x.val))add(R.who,R.b,u.a,u.f,u.idx,'sets '+x.v+' = '+x.val+(u.how?' – '+u.how:''));continue;}
          if(x.kind==='slow'){if(x.v<0.99){out.settings.slow=+x.v.toFixed(2);add(R.who,R.b,edge?'slowToggle':'slowHold',x.f,x.idx,'drive speed × '+x.v);}continue;}
          if(x.kind==='dev'){const held=!edge&&offElse(x);
            if(x.r==='intake')add(R.who,R.b,x.v==='rev'?'intakeReverse':x.v==='off'?'intakeOff':held?'intakeHold':'intakeOn',x.f,x.idx,how);
            else if(x.r==='fly')add(R.who,R.b,x.v==='off'?'flyOff':held?'flyHold':'flyOn',x.f,x.idx,how);
            else if(x.r==='feeder'){if(x.v!=='off')add(R.who,R.b,'launch',x.f,x.idx,how+' – runs the feeder');}
            else if(x.r==='turret')add(R.who,R.b,x.v==='rev'?'turretNudgeR':x.v==='on'?'turretNudgeL':'none',x.f,x.idx,how+' – turret motor/CR servo');
            else if(x.r==='bar')add(R.who,R.b,held?'barHold':'barToggle',x.f,x.idx,how);continue;}
          if(x.kind==='pos'){if(x.r==='turret'){if(/tx|limelight|result|aim|target|bearing|angle\s*\(/i.test(x.args)){out.settings.turretAim='auto';add(R.who,R.b,'turretCenter',x.f,x.idx,how+' – aims with the camera');}
              else{turretPos.push({who:R.who,b:R.b,p:x.p,args:x.args,f:x.f,idx:x.idx,how});}}
            else if(x.r==='bar'){barPos.push({who:R.who,b:R.b,p:x.p,args:x.args,f:x.f,idx:x.idx,held:!edge&&finActs.some(y=>y.kind==='pos'&&y.r==='bar'),how});}}}}}}
  /* how a toggled flag is used elsewhere: if (flag) motor.setPower(1) else ... / flag ? 1 : 0 */
  function usesOf(v,val){const res=[];for(const f of F){const c=f.clean;let m;
      const re=new RegExp('\\bif\\s*\\(\\s*(!?)\\s*'+v+'\\s*\\)','g');
      while((m=re.exec(c))){const p=c.indexOf('(',m.index);const pe=trMatch(c,p);const st=trStmt(c,pe+1);const acts=actsIn(f,st[0],st[1],0,new Set());const neg=!!m[1];if(val!==undefined&&val===neg)continue;
        for(const x of acts){const a=x.kind==='act'?toToggle(x.a,val):x.kind==='dev'&&x.v!=='off'?toToggle(x.r==='intake'?(x.v==='rev'?'intakeReverse':'intakeOn'):x.r==='fly'?'flyOn':x.r==='feeder'?'launch':x.r==='bar'?'barDown':null,val):x.kind==='pos'&&x.r==='bar'?(val===undefined?'barToggle':'barDown'):x.kind==='slow'&&x.v<0.99?(out.settings.slow=+x.v.toFixed(2),'slowToggle'):null;
          if(a)res.push({a,f,idx:x.idx,how:''});}}
      const reT=new RegExp('\\b'+v+'\\s*\\?\\s*([^:;]+):\\s*([^;)]+)','g');
      while((m=reT.exec(c))){const before=c.slice(Math.max(0,m.index-80),m.index);const call=/([A-Za-z_]\w*)\s*\.\s*(setPower|setVelocity|setPosition)\s*\(\s*$/.exec(before);
        const A=num(m[1]),B=num(m[2]);
        if(call){const r=roleOf(call[1]);const a=r==='intake'?'intakeToggle':r==='fly'?'flyToggle':r==='bar'?'barToggle':r==='feeder'?'launch':null;if(a)res.push({a,f,idx:m.index,how:''});}
        else if(isFinite(A)&&isFinite(B)&&Math.min(A,B)>0&&Math.min(A,B)<0.99&&Math.max(A,B)<=1.01){out.settings.slow=+Math.min(A,B).toFixed(2);res.push({a:'slowToggle',f,idx:m.index,how:'drive speed × '+Math.min(A,B)});}}}
    return res;}
  function toToggle(a,val){if(!a)return null;if(val!==undefined)return a;return{intakeOn:'intakeToggle',flyOn:'flyToggle',barDown:'barToggle',intakeReverse:'intakeReverse'}[a]||a;}

  /* analog: setPower(gamepad1.right_trigger), setPower(gamepad1.right_trigger - gamepad1.left_trigger), speed = gamepad1.left_bumper ? 0.4 : 1 */
  for(const f of F){const c=f.clean;let m;
    const re=/\b([A-Za-z_]\w*)\s*\.\s*(setPower|setVelocity|setPosition)\s*\(/g;
    while((m=re.exec(c))){const p=m.index+m[0].length-1;const e=trMatch(c,p);const args=c.slice(p+1,e);const rs=refs(args);if(!rs.length)continue;const r=roleOf(m[1]);
      for(const x of rs){const minus=args.slice(0,x.idx).trimEnd().endsWith('-');
        if(x.b){if(/\?/.test(args)&&r){const a=r==='intake'?'intakeHold':r==='fly'?'flyHold':r==='bar'?'barHold':r==='feeder'?'launch':null;add(x.who,x.b,a,f,m.index,'while held');}
          else if(r==='intake')add(x.who,x.b,minus?'intakeReverse':'intakeHold',f,m.index,'trigger sets the intake power');
          else if(r==='fly')add(x.who,x.b,'flyHold',f,m.index,'trigger sets the flywheel power');
          else if(r==='feeder')add(x.who,x.b,'launch',f,m.index,'trigger runs the feeder');}
        else if(x.stick&&r==='turret')note((x.who==='driver'?'gamepad1':'gamepad2')+' '+({lx:'left stick X',ly:'left stick Y',rx:'right stick X',ry:'right stick Y'}[x.stick])+' turns the turret – map it to “Turret left/right (hold)” on two buttons, or use auto-aim.',f,m.index);
        else if(x.stick&&r&&r!=='drive')note('A stick runs the '+r+' ('+m[1]+'.'+m[2]+') – the simulator only drives with sticks.',f,m.index);}}
    const reT=/\b([A-Za-z_]\w*)\s*=\s*\(?([^;=?]*?\b(?:[A-Za-z_]\w*)\s*\.\s*[A-Za-z_]\w*(?:\s*\(\s*\))?[^;=?]*?)\)?\s*\?\s*([^:;]+):\s*([^;]+);/g;
    while((m=reT.exec(c))){const rs=refs(m[2]).filter(x=>x.b);if(!rs.length)continue;const A=num(m[3]),B=num(m[4]);
      if(isFinite(A)&&isFinite(B)&&A>0&&B>0){const lo=Math.min(A,B);if(lo<0.99){out.settings.slow=+lo.toFixed(2);add(rs[0].who,rs[0].b,'slowHold',f,m.index,'drive speed × '+lo+' while held');}}}}
  /* FTCLib bindings: driverOp.getGamepadButton(GamepadKeys.Button.A).whenPressed(...) */
  for(const f of F){const c=f.clean;let m;const re=/\b([A-Za-z_]\w*)\s*\.\s*getGamepadButton\s*\(\s*GamepadKeys\s*\.\s*Button\s*\.\s*(\w+)\s*\)\s*\.\s*(whenPressed|whileHeld|whenHeld|toggleWhenPressed|whenReleased)\s*\(/g;
    while((m=re.exec(c))){const who=padOf(m[1]);const b=TR_BTN[m[2].toLowerCase().replace(/_/g,'')];if(!who||!b)continue;const p=m.index+m[0].length-1;const e=trMatch(c,p);
      const argsT=c.slice(p+1,e);const first=m[3]==='toggleWhenPressed'?splitTop(argsT)[0]:argsT;const acts=actsIn(f,p+1,p+1+first.length,0,new Set());const hold=/while|whenHeld/.test(m[3]);
      for(const x of acts){let a=x.kind==='act'?x.a:x.kind==='dev'?(x.r==='intake'?'intakeOn':x.r==='fly'?'flyOn':x.r==='feeder'?'launch':null):null;
        if(a&&m[3]==='toggleWhenPressed')a=toToggle(a);if(a&&hold)a={intakeOn:'intakeHold',flyOn:'flyHold',barDown:'barHold'}[a]||a;add(who,b,a,f,x.idx,m[3]);}}}
  /* turret and bar positions -> presets */
  if(turretPos.length){const ps=[...new Set(turretPos.map(t=>t.p).filter(isFinite))].sort((a,b)=>a-b);
    const centerC=num(Object.keys(env).find(k=>/TURRET.*(CENTER|CENTRE|HOME|FORWARD|MID|STRAIGHT|ZERO)|(CENTER|HOME|FORWARD)_?TURRET/i.test(k))||'');
    const center=isFinite(centerC)?centerC:ps.length%2?ps[(ps.length-1)/2]:0.5;
    for(const t of turretPos){const nm=t.args;let a=/LEFT/i.test(nm)?'turretLeft':/RIGHT/i.test(nm)?'turretRight':/CENTER|CENTRE|HOME|FORWARD|MID|STRAIGHT|ZERO/i.test(nm)?'turretCenter':null;
      if(!a&&isFinite(t.p))a=Math.abs(t.p-center)<0.04?'turretCenter':t.p<center?'turretLeft':'turretRight';
      if(a)add(t.who,t.b,a,t.f,t.idx,t.how+' – setPosition('+nm.trim()+')');}
    if(!turretPos.some(t=>/LEFT|RIGHT/i.test(t.args)))note('Turret positions were matched by value (below '+center+' = left, above = right). If your turret turns the other way, swap the two menus.');}
  if(barPos.length){const vals=[...new Set(barPos.map(t=>t.p).filter(isFinite))];
    for(const t of barPos){const nm=t.args;let a=/DOWN|LOWER|DEPLOY|DROP|OUT/i.test(nm)?'barDown':/UP|RAISE|STOW|RETRACT|IN\b/i.test(nm)?'barUp':null;
      if(t.held)a='barHold';else if(!a){a='barToggle';if(vals.length>1)note('Two buttons set the flower bar to different positions, but the names don’t say which is down – both are set to “Flower bar down/up”. Pick “down” and “up” in the menus if you like.',t.f,t.idx);}add(t.who,t.b,a,t.f,t.idx,t.how+' – setPosition('+nm.trim()+')');}}
  /* drive */
  const sticks={driver:new Set(),operator:new Set()};let fc=null,driveF=null,driveIdx=0;
  for(const f of F){const c=f.clean;for(const r of refs(c))if(r.stick){sticks[r.who].add(r.stick);if(!driveF){driveF=f;driveIdx=r.idx;}}
    if(/setTeleOpDrive|setTeleOpMovementVectors/.test(c)){const m=/setTeleOp(?:Drive|MovementVectors)\s*\(([^;]*)\)\s*;/.exec(c);if(m){const a=m[1].split(',').map(x=>x.trim());const last=a[3];if(last==='true')fc=false;else if(last==='false')fc=true;else fc=false;}}
    if(fc===null&&/(getRobotYawPitchRollAngles|getYaw\s*\(|getHeading\s*\(|botHeading|robotHeading|getPosition\(\)\s*\.\s*h\b)/.test(c)&&/Math\s*\.\s*(cos|sin)\s*\(\s*-?\s*\(?\s*[\w.()]*[Hh]eading|Math\s*\.\s*(cos|sin)\s*\(\s*-\s*\w+/.test(c))fc=true;
    if(fc===null&&/rotate|inverse\(\)\s*\.\s*times|\.\s*inverse\(\)/.test(c)&&/heading/i.test(c)&&/setDrivePowers/.test(c))fc=true;}
  for(const who of['driver','operator']){const s=sticks[who];if(!s.size)continue;
    if((s.has('ly')||s.has('lx'))&&s.has('rx'))out[who].sticks='leftDrive';else if((s.has('ry')||s.has('rx'))&&s.has('lx'))out[who].sticks='rightDrive';
    else if(s.has('ly')&&s.has('ry')){out[who].sticks='leftDrive';note('Tank drive (both sticks forward and back) is driven as left stick drives, right stick turns.',driveF,driveIdx);}
    else if(s.has('ly')){out[who].sticks='leftDrive';}}
  if(sticks.driver.size&&sticks.operator.size&&out.driver.sticks!=='none'&&out.operator.sticks!=='none'){out.operator.sticks='none';}
  if(out.driver.sticks!=='none'||out.operator.sticks!=='none')out.settings.fieldCentric=fc===true;
  /* the result */
  for(const x of found){out[x.who].map[x.b]=x.a;out.used[x.who]=true;}
  for(const x of found)out.rows.push({who:x.who,b:x.b,a:x.a,file:x.f.name,line:lineOf(x.f,x.idx),how:x.how});
  for(const who of['driver','operator'])if(out[who].sticks!=='none'){out.used[who]=true;out.rows.unshift({who,b:'sticks',a:out[who].sticks,file:driveF?driveF.name:'',line:driveF?lineOf(driveF,driveIdx):0,how:(out.settings.fieldCentric?'field-centric':'robot-centric')});}
  // two jobs on one button: keep the first, say so
  const seenB={};for(const x of found){const k=x.who+x.b;if(seenB[k]&&seenB[k]!==x.a){note((x.who==='driver'?'gamepad1':'gamepad2')+' '+x.b+' does more than one job ('+ACT[seenB[k]]+', '+ACT[x.a]+') – the simulator uses the first.');out[x.who].map[x.b]=seenB[k];}else seenB[k]=x.a;}
  {const m=F.map(f=>/@TeleOp\s*\(\s*name\s*=\s*"([^"]+)"/.exec(f.src)).find(Boolean);if(m)out.opmode=m[1];}
  if(!found.length&&out.driver.sticks==='none')note('No gamepad buttons or sticks were found in this code.');
  return out;}

// Only explicit times at the beginning of a quick entry are candidates.
// Bare numbers, dates in the body and past times remain part of the title.
const numberNames=['零','一','二','三','四','五','六','七','八','九','十','十一','十二'];
const weekdayIndex:Record<string,number>={'日':0,'天':0,'一':1,'二':2,'三':3,'四':4,'五':5,'六':6};

function finalizeQuick(restRaw:string,at:number,now:number,canCall:boolean){
  let rest=restRaw.trim();
  const explicitNoCall=/不要(?:打)?电话|不用(?:打)?电话|别打电话|仅文字|只发消息/.test(rest);
  const trailingCall=/[，,\s]+(?:打?电话(?:提醒)?|来电提醒|强提醒)$/.exec(rest);
  if(trailingCall)rest=rest.slice(0,trailingCall.index).trim();
  const leadingCall=/^打电话提醒我[，,\s]*(.+)$/.exec(rest);
  const text=(leadingCall?leadingCall[1]:rest).trim().replace(/^提醒我(?=.)/,'').trim();
  const lead=/提醒我/.test(restRaw)?0:/截止|提交|报送/.test(text)?60:/开会|会议|评审|述职|参会/.test(text)?15:0;
  const reminderOffsets=lead&&at-lead*60000>now?[lead]:undefined;
  if(!text||at<=now)return;
  return {
    ...(reminderOffsets?{reminderOffsets}:{}),
    ...(canCall&&!explicitNoCall?{callAlert:true}:{}),
    text,
    remindAt:at,
  };
}

export function quickReminder(value:string,now:number,canCall=false){
  const trimmed=value.trim();
  // 1. Relative offset: "30分钟后 喝水", "半小时后 开会", "2小时后 检查部署"
  const rel=/^(?:(\d{1,3}|半)\s*(分钟|个?小时)后)[，,\s]*(.+)$/.exec(trimmed);
  if(rel){
    const [,amount,unit,rest]=rel;
    const mins=unit==='分钟'?(amount==='半'?30:Number(amount)):(amount==='半'?30:Number(amount)*60);
    if(Number.isFinite(mins)&&mins>=1&&mins<=7*24*60){
      const at=Math.ceil((now+mins*60000)/60000)*60000;
      return finalizeQuick(rest,at,now,canCall);
    }
  }
  // 2. Weekday + time: "周五10点 发周报", "下周一上午9:30 评审"
  const wk=/^(下)?(?:周|星期)([一二三四五六日天])(上午|早上|中午|下午|晚上)?(\d{1,2}|[一二两三四五六七八九十]{1,2})(?:[：:](\d{2})|点(?:(半)|(\d{1,2})分?)?)(?!\d)[，,\s]*(.+)$/.exec(trimmed);
  if(wk){
    const [,nextMark,dayChar,period,clock,mm,half,minutes,rest]=wk;
    let hour=/^\d+$/.test(clock)?Number(clock):numberNames.indexOf(clock.replace('两','二'));
    const minute=half?30:Number(mm??minutes??0);
    if(hour<0||hour>23||minute>59)return;
    if(period==='中午'){if(hour>=1&&hour<=4)hour+=12;else if(hour<11||hour>14)return;}
    else if(period==='下午'||period==='晚上'){if(hour===0)return;if(hour<12)hour+=12;else if(hour===12&&period==='晚上')hour=23;}
    else if(period==='上午'||period==='早上'){if(hour>12)return;if(hour===12)hour=0;}
    const date=new Date(now);
    const targetDow=weekdayIndex[dayChar];
    const currentDow=date.getDay();
    let delta=(targetDow-currentDow+7)%7;
    if(nextMark)delta+=delta===0?7:(currentDow===0?0:7-currentDow>=delta?7:0);
    if(nextMark&&delta<7){
      const daysUntilNextMon=(8-currentDow)%7||7;
      delta=daysUntilNextMon+((targetDow+6)%7);
    }
    date.setDate(date.getDate()+delta);
    date.setHours(hour,minute,0,0);
    if(!nextMark&&date.getTime()<=now)date.setDate(date.getDate()+7);
    return finalizeQuick(rest,date.getTime(),now,canCall);
  }
  // 3. Today/Tomorrow/Day-after + time
  const match=/^(今天|明天|后天)?(上午|早上|中午|下午|晚上)?(\d{1,2}|[一二两三四五六七八九十]{1,2})(?:[：:](\d{2})|点(?:(半)|(\d{1,2})分?)?)(?!\d)[，,\s]*(.+)$/.exec(trimmed);
  if(!match||(!match[1]&&!match[2]))return;
  const [,day,period,clock,mm,half,minutes,rest]=match;
  let hour=/^\d+$/.test(clock)?Number(clock):numberNames.indexOf(clock.replace('两','二'));
  const minute=half?30:Number(mm??minutes??0);
  if(hour<0||hour>23||minute>59)return;
  if(period==='中午'){
    if(hour>=1&&hour<=4)hour+=12;
    else if(hour<11||hour>14)return;
  }else if(period==='下午'||period==='晚上'){
    if(hour===0)return;
    if(hour<12)hour+=12;
    else if(hour===12&&period==='晚上')hour=23;
  }else if(period==='上午'||period==='早上'){
    if(hour>12)return;
    if(hour===12)hour=0;
  }
  const date=new Date(now);
  date.setDate(date.getDate()+['今天','明天','后天'].indexOf(day||'今天'));
  date.setHours(hour,minute,0,0);
  return finalizeQuick(rest,date.getTime(),now,canCall);
}

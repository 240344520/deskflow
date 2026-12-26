import {lazy} from 'react';
import {lunarLabel} from '../server/task-cycle.mjs';
import {Field,loadPanels} from './WorkbenchChoiceField';
export {ChoiceField,ColorChoice,Field,type Choice} from './WorkbenchChoiceField';

const DatePanel=lazy(()=>loadPanels().then(m=>({default:m.DatePanel})));
const TaskTimePanel=lazy(()=>loadPanels().then(m=>({default:m.TaskTimePanel})));

export type DateProps={lunar?:boolean;onCalendar?:(lunar:boolean)=>void;onClear?:()=>void;onDay?:(date:string,allDay:boolean)=>void;onEnd?:(start:string)=>void;dayOnly?:boolean;shortcuts?:[string,string][];label:string;value:string;allDay?:boolean;fixedDay?:string;zone?:string;onChange:(value:string)=>void};
export function DateField(props:DateProps){
  const date=props.value.slice(0,10)||props.fixedDay;
  return <Field label={props.label} panelWidth={props.onCalendar&&!props.fixedDay?408:undefined} text={props.lunar&&date?'农历'+lunarLabel(date)+(props.value.slice(11)?' '+props.value.slice(11):props.dayOnly?' 全天':''):props.fixedDay?(props.value.slice(11)|| (props.dayOnly?'全天':'选择事项时间')):props.value.replace('T',' ')+(props.dayOnly?' 全天':'')} date>{close=>
    <DatePanel {...props} close={close}/>}
  </Field>;
}

export type TaskTimeMode='none'|'allDay'|'single'|'range';
export type TaskTimeValue={
  mode:TaskTimeMode;
  date:string;      // YYYY-MM-DD (used by allDay, or fallback date)
  endDate:string;   // YYYY-MM-DD (used by multi-day allDay; empty or === date for single day)
  start:string;     // YYYY-MM-DDTHH:mm (used by single & range)
  end:string;       // YYYY-MM-DDTHH:mm (used by range)
  lunar:boolean;
};
export type TaskTimeProps={
  label?:string;
  value:TaskTimeValue;
  fixedDay?:string;
  shortcuts?:[string,string][];
  onChange:(next:TaskTimeValue)=>void;
};

function shortDate(day:string,lunar:boolean){
  if(!day)return '';
  if(lunar)return '农历'+lunarLabel(day);
  const nowYear=String(new Date().getFullYear());
  return day.startsWith(nowYear+'-')?day.slice(5):day;
}
export function TaskTimeField({label='事项时间',value,fixedDay,shortcuts,onChange}:TaskTimeProps){
  const {mode,date,endDate,start,end,lunar}=value;
  let main='';
  if(mode==='none'){
    main='';
  }else if(mode==='allDay'){
    const d=date||fixedDay||'';
    const e=endDate&&endDate>d?endDate:'';
    main=e?`${shortDate(d,lunar)} – ${shortDate(e,lunar)}`:shortDate(d,lunar);
  }else if(mode==='single'){
    const d=start.slice(0,10)||fixedDay||'';
    const t=start.slice(11,16);
    main=fixedDay?(t||'选择时刻'):`${shortDate(d,lunar)} ${t}`.trim();
  }else{
    const sd=start.slice(0,10),st=start.slice(11,16);
    const ed=end.slice(0,10),et=end.slice(11,16);
    if(sd&&ed&&sd===ed){
      main=fixedDay?`${st} – ${et}`:`${shortDate(sd,lunar)} ${st} – ${et}`;
    }else{
      main=`${shortDate(sd,lunar)} ${st} – ${shortDate(ed,lunar)} ${et}`;
    }
  }
  const content=<span className="desk-time-summary" data-placeholder={!main||undefined}>
    <span>{main||'不选时间'}</span>
  </span>;
  return <Field label={label} text={main} content={content} panelWidth={396}>{close=>
    <TaskTimePanel value={value} fixedDay={fixedDay} shortcuts={shortcuts} onChange={onChange} close={close}/>}
  </Field>;
}

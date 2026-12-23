import {useEffect,useRef,useState} from 'react';
import {Paperclip,Download,X} from 'lucide-react';
import {deskId,settingsPath,settingsSender} from './workbenchPreferences';
import type {WorkbenchView} from './workbenchView';

type Stored={key:string;name:string};
export function useTaskFiles(view:WorkbenchView,taskId?:string){
  const [id]=useState(()=>taskId??deskId());
  const path='/task-files/'+id;
  const [files,list]=useState<Stored[]>([]);
  const [pending,queue]=useState<{key:string;file:File}[]>([]);
  const [error,warn]=useState('');
  const [retry,setRetry]=useState(false);
  const picker=useRef<HTMLInputElement>(null);
  useEffect(()=>{
    if(!taskId)return;
    const controller=new AbortController();
    fetch(settingsPath+path,{cache:'no-store',signal:controller.signal}).then(async r=>{
      if(!r.ok)throw Error();
      list((await r.json()).files);
    }).catch(()=>{if(!controller.signal.aborted)warn('附件列表读取失败，请重新打开。');});
    return ()=>controller.abort();
  },[path,taskId]);
  function add(items:FileList){
    const next=Array.from(items);
    if(files.length+pending.length+next.length>20)return warn('每条待办最多 20 个附件。');
    if(next.some(f=>!f.size||f.size>80*1024*1024||new TextEncoder().encode(f.name).length>220))
      return warn('请选择非空、单个不超过 80 MB 且文件名不超过 220 字节的文件。');
    warn('');
    queue(old=>[...old,...next.map(file=>({key:deskId(),file}))]);
  }
  async function upload(){
    if(!pending.length)return;
    try{
      const send=await settingsSender(view);
      for(const {file,key} of pending){
        const chunk=512*1024;
        for(let offset=0;offset<file.size;offset+=chunk){
          const result=await send(path+'/'+key+'?size='+file.size+'&offset='+offset,file.slice(offset,offset+chunk),file.name);
          if(result.saved)break;
          if(offset+chunk>=file.size)throw Error('上传未确认');
        }
        queue(old=>old.filter(x=>x.key!==key));
        list(old=>[...old,{key,name:file.name}]);
      }
    }catch(e){
      setRetry(true);
      throw Error('待办已保存，附件未全部上传。可重试附件或移除未上传文件。'+(e as Error).message);
    }
  }
  const drop={
    onDragOver(e:React.DragEvent){
      if(!e.dataTransfer.types.includes('Files'))return;
      e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect='copy';
      e.currentTarget.setAttribute('data-file-over','');
    },
    onDragLeave(e:React.DragEvent){
      if(!(e.relatedTarget instanceof Node)||!e.currentTarget.contains(e.relatedTarget))e.currentTarget.removeAttribute('data-file-over');
    },
    onDrop(e:React.DragEvent){
      if(!e.dataTransfer.types.includes('Files'))return;
      e.preventDefault();e.stopPropagation();e.currentTarget.removeAttribute('data-file-over');
      if(!e.currentTarget.closest('fieldset:disabled'))add(e.dataTransfer.files);
    }
  };
  const field=<div className="task-files">
    <input hidden type="file" multiple ref={picker} onChange={e=>{if(e.target.files)add(e.target.files);e.target.value='';}}/>
    <button type="button" onClick={()=>picker.current?.click()}><Paperclip size={16}/>添加附件<span>或拖入文件</span></button>
    {error&&<small role="alert">{error}</small>}
    {files.map(({key,name})=>{
      const url=settingsPath+path+'/'+key;
      return <div key={key}><a href={url} target="_blank" rel="noopener">{name}</a>
        <a href={url+'?download'} download={name} aria-label={'下载 '+name}><Download size={16}/></a></div>;
    })}
    {pending.map(({key,file})=><div key={key}><span>{file.name} · 待上传</span>
      <button type="button" aria-label={'移除 '+file.name} onClick={()=>queue(old=>old.filter(x=>x.key!==key))}><X size={16}/></button></div>)}
  </div>;
  return {id,field,drop,upload,retry};
}

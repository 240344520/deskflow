import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Search,LoaderCircle} from 'lucide-react';
import WorkbenchEditor from './WorkbenchEditor';
import {searchHdIcons,pickHdIcon,type HdIconItem} from './workbenchPreferences';

// HD-Icons 图标库选择器：搜索并选用 NAS 上 HD-Icons 服务的图标。
export default function HdIconPicker({close,onPicked,initialQuery}:{
  close:()=>void;
  onPicked:(icon:string)=>void;
  initialQuery?:string;
}){
  // 默认用当前项目名称搜索；空标题时回退到通用词。
  const defaultQuery=(initialQuery||'').trim()||'nas';
  const [keyword,setKeyword]=useState(defaultQuery);
  const [items,setItems]=useState<HdIconItem[]>([]);
  const [loading,setLoading]=useState(false);
  const [picking,setPicking]=useState('');
  const [error,setError]=useState('');
  const [searched,setSearched]=useState(false);
  const timer=useRef(0);

  async function runSearch(q:string){
    setKeyword(q);setError('');
    if(!q.trim()){setItems([]);setSearched(false);return;}
    setLoading(true);setSearched(true);
    try{setItems(await searchHdIcons(q.trim()));}
    catch(e){setError((e as Error).message||'搜索失败。');setItems([]);}
    finally{setLoading(false);}
  }

  useEffect(()=>{
    // 打开时按项目名称预搜索，减少一次手动输入。
    void runSearch(defaultQuery);
    return ()=>window.clearTimeout(timer.current);
  },[]);

  function onChange(value:string){
    setKeyword(value);setError('');
    window.clearTimeout(timer.current);
    timer.current=window.setTimeout(()=>{void runSearch(value);},380);
  }

  function onSubmit(event:FormEvent){
    event.preventDefault();
    window.clearTimeout(timer.current);
    void runSearch(keyword);
  }

  async function choose(item:HdIconItem){
    if(picking)return;
    setPicking(item.url);setError('');
    try{
      const icon=await pickHdIcon(item.url);
      if(!icon)throw Error('图标保存失败。');
      onPicked(icon);
    }catch(e){setError((e as Error).message||'选用图标失败。');}
    finally{setPicking('');}
  }

  return <WorkbenchEditor browse title="图标库 · HD-Icons" subject="来自 NAS 上的 HD-Icons 图标库，点选即应用" close={close}
    save={async()=>{}} done="">
    <div className="hd-picker">
      <form className="hd-picker-search" onSubmit={onSubmit}>
        <Search size={16} aria-hidden="true"/>
        <input autoFocus value={keyword} onChange={e=>onChange(e.target.value)} placeholder="搜索图标，如 emby、cloud、115" maxLength={80}/>
        {loading&&<LoaderCircle size={16} className="desk-spin" aria-hidden="true"/>}
      </form>
      {error&&<p className="hd-picker-error" role="alert">{error}</p>}
      {!keyword.trim()&&<p className="hd-picker-hint">输入关键词搜索图标库。</p>}
      {keyword.trim()&&!loading&&!items.length&&!error&&<p className="hd-picker-hint">没有找到匹配的图标，换个关键词试试。</p>}
      <div className="hd-picker-grid">
        {items.map(item=>{
          const active=picking===item.url;
          return <button type="button" key={item.url} className="hd-picker-item" disabled={!!picking}
            title={item.name+' · '+item.type} onClick={()=>void choose(item)}>
            <img src={item.thumb} alt={item.name} loading="lazy"/>
            <span>{item.name.replace(/\.[^.]+$/,'')}</span>
            {active&&<LoaderCircle size={14} className="desk-spin hd-picker-busy"/>}
          </button>;
        })}
      </div>
      {searched&&items.length>0&&<p className="hd-picker-count">共 {items.length} 个图标</p>}
    </div>
  </WorkbenchEditor>;
}

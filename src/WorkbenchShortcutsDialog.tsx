import {useEffect} from 'react';
import {createPortal} from 'react-dom';
import {Keyboard,X} from 'lucide-react';

const SHORTCUTS:[string,string][]=[
  ['⌘ / Ctrl + K','打开工作台命令面板（搜工具、待办、便签）'],
  ['Alt + N','任意分页弹出全局灵感速记（存入便签或直接转待办）'],
  ['?','打开或关闭本快捷键速查表'],
  ['双击大时钟','进入全屏番茄专注模式（3 种白噪音与 7 日专注记录）'],
  ['Space / Esc','专注模式下暂停或继续 / 退出或最小化'],
  ['拖拽待办到日历','在月历或周历中直接安排或修改待办日期'],
  ['自然语言快录','在待办输入框输入「明天下午3点 复盘」或「30分钟后 喝水」自动定时'],
];

export default function WorkbenchShortcutsDialog({onClose}:{onClose:()=>void}){
  useEffect(()=>{
    const onKey=(e:KeyboardEvent)=>{
      if(e.key==='Escape'||e.key==='?'){e.preventDefault();onClose();}
    };
    window.addEventListener('keydown',onKey);
    return ()=>window.removeEventListener('keydown',onKey);
  },[onClose]);

  return createPortal(<div className="desk-shortcuts-backdrop" role="dialog" aria-modal="true" aria-label="工作台快捷键速查" onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
    <div className="desk-shortcuts-card">
      <header>
        <h2><Keyboard size={18}/>工作台效率快捷键</h2>
        <button type="button" onClick={onClose} aria-label="关闭快捷键面板"><X size={18}/></button>
      </header>
      <ul className="desk-shortcuts-list">
        {SHORTCUTS.map(([keys,desc])=><li key={keys}>
          <kbd>{keys}</kbd>
          <span>{desc}</span>
        </li>)}
      </ul>
      <footer><small>DeskFlow Open-Source Personal Workbench</small></footer>
    </div>
  </div>,document.body);
}

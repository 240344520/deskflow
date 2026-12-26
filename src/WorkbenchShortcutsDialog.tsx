import {useEffect} from 'react';
import {Keyboard,X} from 'lucide-react';

const SHORTCUTS:[string,string][]=[
  ['⌘ / Ctrl + K','打开工作台命令面板（搜工具、待办、便签与快捷操作）'],
  ['?','打开或关闭本快捷键速查表'],
  ['双击大时钟','进入全屏番茄专注模式（支持柔雨白噪音与今日统计）'],
  ['Space / Esc','专注模式下暂停或继续 / 退出专注'],
  ['F2','在待办清单中直接行内重命名当前选中的待办'],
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

  return <div className="desk-shortcuts-backdrop" role="dialog" aria-modal="true" aria-label="工作台快捷键速查" onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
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
      <footer><small>DeskFlow 开源个人工作台效率快捷键</small></footer>
    </div>
  </div>;
}

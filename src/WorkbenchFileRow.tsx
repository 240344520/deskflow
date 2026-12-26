import {type ComponentPropsWithRef,type ReactNode} from 'react';
import {File,FileArchive,FileAudio,FileCode,FileImage,FileSpreadsheet,FileText,FileVideo} from 'lucide-react';
import './workbench-messages.css';

export function ensureAttachmentsStyles(){
  // Lightweight native file row no longer requires external chat attachment stylesheets.
}

function formatBytes(bytes?:number){
  if(typeof bytes!=='number'||!Number.isFinite(bytes)||bytes<=0)return '';
  if(bytes<1024)return `${bytes} B`;
  if(bytes<1024*1024)return `${(bytes/1024).toFixed(bytes<10240?1:0)} KB`;
  return `${(bytes/(1024*1024)).toFixed(bytes<10*1024*1024?1:0)} MB`;
}

function fileIcon(name:string){
  const ext=(name.match(/\.([a-z0-9]{1,8})$/i)?.[1]||'').toLowerCase();
  if(/^(png|jpe?g|gif|webp|avif|svg|bmp|heic|ico)$/.test(ext))return FileImage;
  if(/^(mp4|mov|webm|m4v|mkv|avi|ogv)$/.test(ext))return FileVideo;
  if(/^(mp3|wav|m4a|ogg|flac|aac)$/.test(ext))return FileAudio;
  if(/^(zip|rar|7z|tar|gz|tgz|bz2|xz)$/.test(ext))return FileArchive;
  if(/^(xlsx?|csv|ods|numbers)$/.test(ext))return FileSpreadsheet;
  if(/^(ts|tsx|js|jsx|mjs|cjs|py|go|rs|java|c|cpp|h|css|scss|html|json|yaml|yml|toml|sql|sh|xml)$/.test(ext))return FileCode;
  if(/^(pdf|docx?|md|txt|rtf|pptx?|key|pages)$/.test(ext))return FileText;
  return File;
}

type Props=ComponentPropsWithRef<'button'>&{name:string;bytes?:number;action?:ReactNode;fill?:ReactNode};
export function WorkbenchFileRow({name,bytes,action,fill,children,...button}:Props){
  const Icon=fileIcon(name);
  const sizeText=formatBytes(bytes);
  return <div className="workbench-file-row">{fill}
    <button {...button} type="button" className="workbench-file-label workbench-file-open">
      <Icon size={16} aria-hidden="true" style={{flex:'none',opacity:0.78}}/>
      <span className="workbench-file-name"><bdi dir="auto">{name}</bdi></span>
      {sizeText&&<small className="workbench-file-size" style={{opacity:0.62,fontSize:'11.5px',flex:'none',fontVariantNumeric:'tabular-nums'}}>{sizeText}</small>}
      {children}
    </button>
    {action}
  </div>;
}

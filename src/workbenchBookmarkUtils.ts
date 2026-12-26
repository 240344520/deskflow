import type {Bookmark} from './workbenchPreferences';

export type BookmarkEntry={url:string;title:string;folder?:string;icon?:string};
export type BookmarkSource={text:string;title?:string};

export const bookmarkDropTypes=['text/uri-list','text/plain','text/x-moz-url','text/html'];

export function checkBookmarkCapacity(bookmarks:Bookmark[]){
  if(bookmarks.length>1000)throw Error('工作台最多保存 1000 个书签。');
  if(new TextEncoder().encode(JSON.stringify(bookmarks)).length>256*1024)
    throw Error('已超出工作台书签容量。');
}

export function droppedChromeTitle(url:string){
  if(document.documentElement.dataset.chromeBookmarkDrop!=='1')return Promise.resolve(undefined);
  return new Promise<string|undefined>(resolve=>{
    function finish(title?:string){
      window.clearTimeout(timer);
      window.removeEventListener('workbench-bookmark-drop-title',receive);
      resolve(title);
    }
    function receive(event:Event){
      const result=(event as CustomEvent<{url?:string;title?:string}>).detail;
      if(result?.url===url)finish(typeof result.title==='string'?result.title:undefined);
    }
    const timer=window.setTimeout(()=>finish(),1500);
    window.addEventListener('workbench-bookmark-drop-title',receive);
    window.dispatchEvent(new CustomEvent('workbench-bookmark-title',{detail:url}));
  });
}

export function address(value:string){
  try{
    const u=new URL(value.trim());
    if(/^https?:$/.test(u.protocol)&&!u.username&&!u.password&&u.href.length<=4096)return u.href;
  }catch{/* Ignore unsupported bookmark types. */}
}

const services=new Map(Object.entries({
  'gemini.google.com':'Google Gemini','chatgpt.com':'ChatGPT','claude.ai':'Claude',
  'chat.deepseek.com':'DeepSeek','www.perplexity.ai':'Perplexity','aistudio.google.com':'Google AI Studio',
  'notebooklm.google.com':'NotebookLM','www.google.com':'Google','github.com':'GitHub',
  'www.baidu.com':'百度','www.youtube.com':'YouTube','mail.google.com':'Gmail',
}));

function isRawAddressLabel(value:string,url:string){
  const trimmed=value.trim();
  if(!trimmed)return true;
  const parsed=new URL(url);
  const lower=trimmed.toLowerCase();
  return lower===parsed.hostname.toLowerCase()||lower===parsed.host.toLowerCase()||lower===(parsed.host+'/').toLowerCase()||address(trimmed)===url;
}

export function bookmarkTitle(url:string,label=''){
  const {hostname,host}=new URL(url);
  const title=label.trim();
  if(title&&!isRawAddressLabel(title,url))return title;
  return services.get(hostname)??(host!==hostname?host:hostname);
}

export function parseBookmarksHtml(html:string,selection=false){
  // Template contents stay inert, including embedded icons and external resources.
  const template=document.createElement('template');
  template.innerHTML=html;
  const isNetscape=/NETSCAPE-Bookmark-file|<!DOCTYPE\s+NETSCAPE/i.test(html)||!!template.content.querySelector('dt > h3, dt > a[href]');
  if(selection&&!isNetscape&&!template.content.querySelector('dl[data-workbench-selection="2"]'))
    throw Error('请导入浏览器导出的 HTML 书签文件，或更新「工作台 · 选择 Chrome 书签」扩展后再试。');
  const items:BookmarkEntry[]=[];
  const walk=(root:ParentNode,folder?:string)=>{
    let currentFolder=folder;
    for(const child of Array.from(root.children)){
      const tag=child.tagName.toLowerCase();
      if(tag==='h3'){
        const name=child.textContent?.trim().slice(0,32).trim();
        if(name&&!/^(?:书签栏|Bookmarks Bar|Bookmarks Toolbar|收藏夹栏|其他书签|Other Bookmarks|Favorites Bar)$/i.test(name))currentFolder=name;
      }else if(tag==='a'&&child.hasAttribute('href')){
        items.push({
          url:child.getAttribute('href')!,
          title:child.textContent?.trim()||child.getAttribute('title')||child.querySelector('img')?.alt||'',
          folder:child.getAttribute('data-workbench-folder')?.trim().slice(0,32).trim()||currentFolder||undefined,
        });
      }else if(tag==='dl'||tag==='dt'||tag==='p'||tag==='div'||tag==='ul'||tag==='li'){
        walk(child,currentFolder);
      }
    }
  };
  walk(template.content);
  if(!items.length){
    for(const a of template.content.querySelectorAll('a[href]')){
      items.push({url:a.getAttribute('href')!,title:a.textContent?.trim()||a.getAttribute('title')||a.querySelector('img')?.alt||'',
        folder:a.getAttribute('data-workbench-folder')?.trim().slice(0,32).trim()||undefined});
    }
  }
  return items;
}

export function dropped(data:DataTransfer):BookmarkSource{
  const [moz,title]=data.getData('text/x-moz-url').split(/\r?\n/);
  const links=parseBookmarksHtml(data.getData('text/html'));
  const urls=(raw:string)=>raw.split(/\r?\n/).flatMap(value=>address(value)??[]);
  const uri=urls(data.getData('text/uri-list'));
  const plain=data.getData('text/plain').trim();
  const addresses=[uri,urls(moz),links.flatMap(link=>address(link.url)??[]),urls(plain)].find(list=>list.length);
  if(!addresses?.length)return {text:''};
  const [url]=addresses;
  if(addresses.length>1)return {text:addresses.join('\n')};
  const link=links.find(link=>address(link.url)===url);
  // A drag can expose several representations. Only pair labels with the same URL.
  const label=[address(moz)===url?title:'',link?.title,
    address(moz)===url?data.getData('text/x-moz-url-desc'):'',uri.length?plain:''].find(value=>
      value?.trim()&&!/[\r\n]/.test(value)&&!address(value)&&!isRawAddressLabel(value,url));
  return {text:url,title:label?bookmarkTitle(url,label).slice(0,120):undefined};
}

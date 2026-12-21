import type {DeskTask} from './workbenchPreferences';
import { memo, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Check,AlarmClock, Bell, ChevronRight, Download, File, FileBarChart2, FileText, Folder, MessageSquare, Newspaper, ShieldAlert, Sun } from 'lucide-react';
import ResourceEmptyState from './ResourceEmptyState';
import SideDrawer from './SideDrawer';
import {leaveDialog} from './dialogMotion';
import MessageBody from './MessageBody';
import { mobilePageQuery } from './bodyScrollLock';
import type { WorkbenchView } from './workbenchView';
import { workbenchMessagesEndpoint as endpoint } from './workbenchMessageSummary';
import { useAccount } from './WorkspaceProvider';
import './workbench-messages.css';

const time = new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
type Attachment = { name: string; url: string; type: 'image' | 'video' | 'audio' | 'file' };
type MessageGroup = { type: 'task' | 'project' | 'session' | 'topic'; key?: string; title?: string; count?: number };
type Message = {
  reminderTaskId?: string;
  id: string;
  title: string;
  source: string;
  text: string;
  createdAt: string;
  attachments: Attachment[];
  unread: boolean;
  group?: MessageGroup;
  kind?: 'notice' | 'report' | 'alert' | 'file';
  icon?: string;
};

function ReminderActions({message,tasks}:{message:Message;tasks?:DeskTask[]}){
  const {id,text}=message;
  const [status,set]=useState('');
  const [retry,setRetry]=useState('');
  const [expanded,expand]=useState(false);
  const at=Number(id.split('-')[0]);
  const match=tasks?.find(task=>task.remindAt===at&&task.text===text&&at<=Date.now()&&
    task.id===message.reminderTaskId);
  async function apply(action:string){
    if(status&&!retry)return;
    setRetry('');set('同步中…');
    try{
      const api='/api/workbench';
      const {preferencesToken}=await fetch(api,{cache:'no-store'}).then(r=>r.json());
      const res=await fetch(api+'/preferences/reminder',{method:'PUT',headers:{'content-type':'application/json','x-resource-token':preferencesToken},body:JSON.stringify({message:id,action})});
      if(res.ok){set(action==='complete'?'已完成':'提醒已更新');window.dispatchEvent(new Event('desk-task-changed'));return;}
      if([409,404].includes(res.status)){set('任务已更新，这条提醒已失效');return;}
      throw Error();
    }catch{setRetry(action);set('同步失败，重试');}
  }
  return <div className="desk-reminder-actions" role="status">
    {status&&!retry?status:!match?'历史提醒':match.done?'已完成':
      retry?<button type="button" onClick={()=>void apply(retry)}>{status}</button>:<>
        <button type="button" onClick={()=>void apply('complete')}><Check size={16}/>标记完成</button>
        <button type="button" aria-expanded={expanded} onClick={()=>expand(!expanded)}><Bell size={15}/>稍后提醒<ChevronRight size={14}/></button>
        {expanded&&<div className="desk-snooze" role="group" aria-label="选择再次提醒的时间">
          {[['later','10 分钟后'],['hour','1 小时后'],['tomorrow','明早 9 点']].map(([action,label])=>
            <button type="button" key={action} aria-label={label+'提醒我'} onClick={()=>void apply(action)}>{label}</button>)}
        </div>}
      </>}
  </div>;
}
const groupTitle = (message: Message) => message.group?.title ?? message.title;

type MessagePage = { messages: Message[]; next: string | null; unreadCount: number };
const listCache = { messages: null as Message[] | null, next: null as string | null };
const groupHistoryCache = new Map<string, { messages: Message[]; next: string | null }>();

async function loadMessages(params: URLSearchParams, signal: AbortSignal): Promise<MessagePage> {
  const response = await fetch(`${endpoint}?${params}`, { signal, cache: 'no-store' });
  if (!response.ok) throw Error('暂时无法读取消息。');
  return response.json();
}

export default function WorkbenchMessages({ tasks }: { tasks?:DeskTask[];view: WorkbenchView }) {
  const { workbenchMessages } = useAccount();
  const { summary, acknowledge, refresh } = workbenchMessages;
  const unreadCount = summary?.unreadCount ?? 0;
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const messageEntry = useRef<HTMLButtonElement>(null);

  const closeMessages = useCallback(() => {
    setOpen(false);
    setTarget(null);
  }, []);

  function openMessages(trigger: HTMLButtonElement) {
    refresh();
    trigger.focus({ preventScroll: true });
    setOpen(true);
  }

  useEffect(() => {
    const url = new URL(location.href);
    if (url.searchParams.get('messages') !== '1') return;
    setTarget(url.searchParams.get('message'));
    url.searchParams.delete('messages');
    url.searchParams.delete('message');
    window.history.replaceState(window.history.state, '', url);
    messageEntry.current?.click();
  }, []);

  const unreadId = useId();
  return (
    <>
      <button
        ref={messageEntry}
        type="button"
        className="workbench-message-entry"
        aria-label="查看工作台消息"
        aria-describedby={unreadCount > 0 ? unreadId : undefined}
        aria-haspopup="dialog"
        onClick={event => openMessages(event.currentTarget)}
      >
        <span key={unreadCount} className="workbench-message-bell">
          <Bell size={19} aria-hidden="true" />
          {unreadCount > 0 && <span className="workbench-message-dot" aria-hidden="true" />}
        </span>
      </button>
      {unreadCount > 0 && <span className="sr-only" id={unreadId}>{unreadCount} 条未读消息</span>}
      {open && (
        <MessageDialog tasks={tasks}
          target={target}
          close={closeMessages}
          acknowledge={acknowledge}
          unreadCount={unreadCount}
        />
      )}
    </>
  );
}

function MessageDialog({tasks,
  target,
  close,
  acknowledge,
  unreadCount,
}: {tasks?:DeskTask[];
  target: string | null;
  close: () => void;
  acknowledge: (count: number) => void;
  unreadCount: number;
}) {
  const request=useRef<AbortController>(null);
  const listNode=useRef<HTMLDivElement>(null);
  function dismissMessages(){
    const drawer=listNode.current?.closest('dialog');
    if(!drawer||!matchMedia(mobilePageQuery).matches){close();return;}
    leaveDialog(drawer,close,()=>({opacity:0,translate:'32px 0'}));
  }
  const historyRequest = useRef<AbortController>(null);
  const [messages, setMessages] = useState<Message[]>(() => listCache.messages ?? []);
  const [next, setNext] = useState<string | null>(() => listCache.next);
  const [pending, setPending] = useState(!listCache.messages);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState<Message | null>(null);
  const [group, setGroup] = useState<Message | null>(null);
  const [history, setHistory] = useState<Message[]>([]);
  const [historyNext, setHistoryNext] = useState<string | null>(null);
  const [historyPending, setHistoryPending] = useState(false);
  const [historyError, setHistoryError] = useState(false);
  const threadScroll=useRef<{height:number;top:number}|'latest'|null>(null);
  const [savingAll, setSavingAll] = useState(false);
  const detail = useRef<HTMLElement>(null);

  async function markRead(id?: string) {
    if (!id) setSavingAll(true);
    try {
      const res = await fetch(`${endpoint}/read`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(id ? { id } : { all: true }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (typeof data.unreadCount === 'number') acknowledge(data.unreadCount);
      setMessages(items => items.map(m => (!id || m.id === id ? { ...m, unread: false } : m)));
      setHistory(items => items.map(m => (!id || m.id === id ? { ...m, unread: false } : m)));
    } finally {
      if (!id) setSavingAll(false);
    }
  }

  const listBoundary=useRef<HTMLDivElement>(null);
  const historyBoundary=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const list=!selected&&!group;
    const boundary=list?listBoundary.current:historyBoundary.current;
    const cursor=list?next:historyNext;
    const activeRequest=list?request:historyRequest;
    if(!boundary||!cursor)return;
    const pane=boundary.closest('.side-drawer-body');
    if(!pane)return;
    const observer=new IntersectionObserver(([entry])=>{
      if(!entry?.isIntersecting||activeRequest.current)return;
      if(list)void load(cursor);
      else if(group)void loadHistory(group,cursor);
    },{root:pane,rootMargin:list?'0px 0px 100px':'100px 0px 0px'});
    observer.observe(boundary);
    return ()=>observer.disconnect();
  });

  async function load(before?: string) {
    request.current?.abort();
    const current = (request.current = new AbortController());
    if (before || !listCache.messages) setPending(true);
    setError(false);
    try {
      const result = await loadMessages(new URLSearchParams(before ? { view: 'groups', before } : { view: 'groups' }), current.signal);
      if (current.signal.aborted) return;
      setMessages(items => {
        const merged = before ? appendMessages(items, result.messages,true) : result.messages;
        if (!before) { listCache.messages = merged; listCache.next = result.next; }
        return merged;
      });
      setNext(result.next);
      acknowledge(result.unreadCount);
    } catch {
      if (!current.signal.aborted) setError(true);
    } finally {
      if(request.current===current)request.current=null;
      if (!current.signal.aborted) setPending(false);
    }
  }

  async function loadHistory(entry: Message, before?: string) {
    historyRequest.current?.abort();
    const current = (historyRequest.current = new AbortController());
    const gKey = entry.group?.key??`${entry.group?.type ?? 'm'}:${entry.group?.title ?? entry.id}`;
    if (before || !groupHistoryCache.has(gKey)) setHistoryPending(true);
    setHistoryError(false);
    try {
      const params = new URLSearchParams({ group: entry.id });
      if (before) params.set('before', before);
      const result = await loadMessages(params, current.signal);
      if (current.signal.aborted) return;
      const pane=detail.current?.closest('.side-drawer-body');
      threadScroll.current=before&&pane?{height:pane.scrollHeight,top:pane.scrollTop}:'latest';
      setHistory(items => {
        const merged = before ? appendMessages(items, result.messages) : result.messages;
        if (!before) groupHistoryCache.set(gKey, { messages: merged, next: result.next });
        return merged;
      });
      setHistoryNext(result.next);
      for (const m of result.messages) if (m.unread) void markRead(m.id);
    } catch {
      if (!current.signal.aborted) setHistoryError(true);
    } finally {
      if(historyRequest.current===current)historyRequest.current=null;
      if (!current.signal.aborted) setHistoryPending(false);
    }
  }

  useEffect(() => {
    void load();
    if (target) {
      void loadMessages(new URLSearchParams({ id: target }), new AbortController().signal)
        .then(res => {
          const item = res.messages[0];
          if (item) {
            setSelected(item);
            if (item.unread) void markRead(item.id);
          }
        })
        .catch(() => {});
    }
    return () => {
      request.current?.abort();
      historyRequest.current?.abort();
    };
  }, [target]);

  useLayoutEffect(() => {
    if (!selected && !group) return;
    const pane = detail.current?.closest('.side-drawer-body');
    if (pane) pane.scrollTop = 0;
  }, [selected, group]);

  useLayoutEffect(()=>{
    const position=threadScroll.current, pane=detail.current?.closest('.side-drawer-body');
    if(!group||!position||!pane)return;
    threadScroll.current=null;
    pane.scrollTop=position==='latest'?pane.scrollHeight:position.top+pane.scrollHeight-position.height;
  },[group,history]);

  function goBack() {
    if (selected || group) {
      setSelected(null);
      setGroup(null);
      setHistory([]);
      return;
    }
    close();
  }

  function renderAttachments(attachments: Attachment[]) {
    if (!attachments.length) return null;
    return (
      <div className="workbench-message-attachments" aria-label="消息附件">
        {attachments.map(att => {
          if (att.type === 'image') return <img key={att.url} className="df-msg-att-img" src={att.url} alt={att.name} loading="lazy" />;
          if (att.type === 'video') return <video key={att.url} className="df-msg-att-video" src={att.url} controls preload="metadata" />;
          if (att.type === 'audio') return <audio key={att.url} src={att.url} controls preload="metadata" />;
          return (
            <a key={att.url} className="workbench-message-file" href={`${att.url}?download=1`} download={att.name}>
              <AttachmentIcon name={att.name} />
              <span>{att.name}</span>
              <Download size={18} aria-hidden="true" />
            </a>
          );
        })}
      </div>
    );
  }

  function renderMessage(message: Message) {
    return (
      <MessageBody text={message.text || ''} time={Date.parse(message.createdAt)}>
        {renderAttachments(message.attachments)}
        {message.reminderTaskId && <ReminderActions key={message.id} message={message} tasks={tasks} />}
      </MessageBody>
    );
  }

  const headingMessage = selected ?? group;
  return (
    <SideDrawer
      mobilePage={matchMedia(mobilePageQuery).matches}
      title={selected?.title ?? (group ? groupTitle(group) : '工作台消息')}
      titleIcon={headingMessage ? <MessageSourceIcon message={headingMessage} heading /> : <Bell size={20} aria-hidden="true" />}
      onBack={selected || group ? goBack : undefined}
      backLabel="返回消息列表"
      closeLabel="关闭工作台消息"
      onClose={dismissMessages}
      width={selected || group ? 520 : 380}
      className="workbench-message-drawer"
      bodyClassName="workbench-message-drawer-body"
    >
      {() => (
        <>
          <div ref={listNode} className="workbench-message-list" hidden={!!selected || !!group}>
            {unreadCount > 0 && (
              <div className="workbench-message-list-actions">
                <div className="workbench-unread-actions">
                  <span>{unreadCount} 条未读</span>
                  <button type="button" className="text-button" disabled={savingAll || pending} onClick={() => void markRead()}>
                    {savingAll ? '正在标为已读' : '全部标为已读'}
                  </button>
                </div>
              </div>
            )}
            {messages.map(message => (
              <MessageRow
                key={message.group?.key??message.id}
                message={message}
                grouped={!!message.group}
                onOpen={() => {
                  if (message.group) {
                    setGroup(message);
                    const gKey = message.group.key??`${message.group.type}:${message.group.title ?? message.id}`;
                    const cached = groupHistoryCache.get(gKey);
                    setHistory(cached ? cached.messages : [message]);
                    setHistoryNext(cached ? cached.next : null);
                    void loadHistory(message);
                  } else {
                    setSelected(message);
                    if (message.unread) void markRead(message.id);
                  }
                }}
              />
            ))}
            {pending && <p role="status">正在读取消息…</p>}
            {error && (
              <div role="alert">
                暂时无法读取消息。{' '}
                <button className="text-button" type="button" onClick={() => void load(next ?? undefined)}>重试</button>
              </div>
            )}
            {!pending && !error && !messages.length && <ResourceEmptyState title="暂无消息" />}
            {!pending&&!error&&!savingAll&&next&&<div ref={listBoundary} className="workbench-message-boundary" aria-hidden="true"/>}
          </div>
          {group && (
            <section className="workbench-message-thread" ref={detail} aria-label="消息历史">
              {historyPending && <p role="status">正在读取消息…</p>}
              {historyError&&<div role="alert">暂时无法读取消息。 <button className="text-button" type="button" onClick={()=>void loadHistory(group,historyNext??undefined)}>重试</button></div>}
              {!historyPending&&!historyError&&historyNext&&<div ref={historyBoundary} className="workbench-message-boundary" aria-hidden="true"/>}
              {[...history].reverse().map(message => (
                <article className="workbench-message-detail" key={message.id}>
                  {renderMessage(message)}
                </article>
              ))}
            </section>
          )}
          {selected && (
            <article className="workbench-message-detail" ref={detail}>
              {renderMessage(selected)}
            </article>
          )}
        </>
      )}
    </SideDrawer>
  );
}

function appendMessages(items:Message[],page:Message[],byGroup=false){
  const key=(item:Message)=>(byGroup?item.group?.key:undefined)??item.id;
  const existing=new Set(items.map(key));
  return [...items,...page.filter(item=>!existing.has(key(item)))];
}

function AttachmentIcon({name}: {name: string}) {
  const ext = /\.([a-z0-9]{1,4}|markdown)$/i.exec(name)?.[1].toUpperCase().replace('MARKDOWN','MD');
  return <span className="df-file-icon" data-ext={ext} data-long={ext?.length===4||undefined} aria-hidden="true">
    <File size={38} fill="currentColor" strokeWidth={1} />
  </span>;
}

function MessageSourceIcon({ message, heading = false }: { message: Message; heading?: boolean }) {
  const haystack = `${message.source || ''} ${message.title || ''} ${message.group?.title || ''}`;
  const isTodo = message.reminderTaskId || /待办|提醒|日程/.test(haystack);
  const isAlert = message.kind === 'alert' || /告警|异常|故障|监控|离线|失败/.test(haystack);
  const isReport = message.kind === 'report' || /日报|周报|汇总|巡检|简报/.test(haystack);
  const isNews = /资讯|头条|新闻/.test(haystack);

  const tone = isTodo ? 'tone-todo' : isAlert ? 'tone-alert' : isNews ? 'tone-news' : isReport ? 'tone-brief'
    : message.kind === 'file' ? 'tone-file' : message.group?.type === 'session' ? 'tone-session'
    : message.group?.type === 'project' ? 'tone-project' : 'tone-notice';
  const Icon = isTodo ? AlarmClock : isAlert ? ShieldAlert : isNews ? Newspaper : isReport ? Sun
    : message.kind === 'file' ? FileText : message.group?.type === 'session' ? MessageSquare
    : message.group?.type === 'project' ? Folder : message.kind === 'report' ? FileBarChart2 : Bell;
  const cls = heading ? 'workbench-message-heading-icon' : 'workbench-message-source-icon';

  return (
    <span className={`${cls} is-badge ${tone}`} aria-hidden="true">
      <Icon size={heading ? 14 : 20} strokeWidth={2.1} />
    </span>
  );
}

const MessageRow = memo(function MessageRow({ message, grouped, onOpen }: { message: Message; grouped: boolean; onOpen: () => void }) {
  const title = grouped ? groupTitle(message) : message.title;
  const summary=(message.text||'').replace(/\s+/g,' ').trim();
  const excerpt=[summary,message.attachments[0]?.name,message.title,message.source]
    .find(value=>value&&value!==title);
  return (
    <button type="button" className="workbench-message-row" data-unread={message.unread||undefined} onClick={onOpen}>
      <MessageSourceIcon message={message} />
      <span className="workbench-message-row-text">
        <strong>{title}</strong>
        {excerpt&&<span className="workbench-message-meta workbench-message-excerpt">{excerpt}</span>}
      </span>
      <span className="workbench-message-row-end">
        {message.unread && <span className="workbench-message-dot" aria-label="未读" />}
        <time className="workbench-message-meta" dateTime={message.createdAt}>{time.format(new Date(message.createdAt))}</time>
        <ChevronRight size={17} aria-hidden="true" />
      </span>
    </button>
  );
});

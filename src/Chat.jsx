import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Copy, Heart, MessageCircle, Plus, Send, ShieldCheck, Star, Users, X } from 'lucide-react';
import { supabase } from './supabase';
import { mergeMessagesById } from './interaction';

export default function Chat({session,onClose}) {
  const uid=session.user.id;
  const [code,setCode]=useState('');
  const [codeInput,setCodeInput]=useState('');
  const [connections,setConnections]=useState([]);
  const [requests,setRequests]=useState([]);
  const [conversations,setConversations]=useState([]);
  const [profiles,setProfiles]=useState({});
  const [active,setActive]=useState(null);
  const [messages,setMessages]=useState([]);
  const [messagesLoading,setMessagesLoading]=useState(false);
  const refreshTimer=useRef(null);
  const [draft,setDraft]=useState('');
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [encryptionNoticeDismissed,setEncryptionNoticeDismissed]=useState(false);
  const [groupOpen,setGroupOpen]=useState(false);
  const [groupTitle,setGroupTitle]=useState('');
  const [selected,setSelected]=useState([]);
  const [memberProfiles,setMemberProfiles]=useState({});
  const [friendshipProgress,setFriendshipProgress]=useState({});
  const [sharedCollectibles,setSharedCollectibles]=useState({});

  const refresh=useCallback(async()=>{
    const [codeResult,linkResult,chatResult]=await Promise.all([
      supabase.rpc('get_my_chat_code'),
      supabase.from('skycall_chat_connections').select('id,requester_id,addressee_id,status,created_at').or('requester_id.eq.'+uid+',addressee_id.eq.'+uid).order('created_at',{ascending:false}),
      supabase.from('skycall_chat_conversations').select('id,kind,title,created_at,skycall_chat_members(user_id)').order('created_at',{ascending:false})
    ]);
    if(codeResult.error)throw codeResult.error;
    if(linkResult.error)throw linkResult.error;
    if(chatResult.error)throw chatResult.error;
    setCode(codeResult.data||'');
    const rows=linkResult.data||[];
    const accepted=rows.filter(x=>x.status==='accepted').map(x=>({...x,other:x.requester_id===uid?x.addressee_id:x.requester_id}));
    setConnections(accepted);
    setRequests(rows.filter(x=>x.status==='pending'&&x.addressee_id===uid));
    const ids=[...new Set(accepted.map(x=>x.other))];
    if(ids.length){
      const [{data,error},{data:profileRows,error:profileError}]=await Promise.all([
        supabase.from('skycall_chat_profiles').select('user_id,account_code').in('user_id',ids),
        supabase.from('skycall_profiles').select('user_id,display_name,status,avatar_path').in('user_id',ids)
      ]);
      if(error)throw error;
      if(profileError)throw profileError;
      setProfiles(Object.fromEntries((data||[]).map(p=>[p.user_id,p.account_code])));
      const visibleProfiles=Object.fromEntries(await Promise.all((profileRows||[]).map(async p=>{
        let avatar_url='';
        if(p.avatar_path){
          const {data:signed,error:signedError}=await supabase.storage.from('skycall-avatars').createSignedUrl(p.avatar_path,3600);
          if(!signedError)avatar_url=signed?.signedUrl||'';
        }
        return [p.user_id,{...p,avatar_url}];
      })));
      setMemberProfiles(visibleProfiles);
      const {data:progressRows,error:progressError}=await supabase.from('skycall_friendship_progress').select('member_low,member_high,message_count').or('member_low.eq.'+uid+',member_high.eq.'+uid);
      if(progressError)throw progressError;
      const progress={};
      for(const row of progressRows||[]){const other=row.member_low===uid?row.member_high:row.member_low;progress[other]=Number(row.message_count)||0;}
      setFriendshipProgress(progress);
      const {data:earnedRows,error:earnedError}=await supabase.from('skycall_friendship_collectibles').select('member_low,member_high,friendship_level,heart_type_id,earned_at').or('member_low.eq.'+uid+',member_high.eq.'+uid).order('friendship_level',{ascending:true});
      if(earnedError)throw earnedError;
      const typeIds=[...new Set((earnedRows||[]).map(row=>row.heart_type_id))];
      let typeMap={};
      if(typeIds.length){
        const {data:typeRows,error:typeError}=await supabase.from('skycall_heart_types').select('id,name,rarity,note,color').in('id',typeIds);
        if(typeError)throw typeError;
        typeMap=Object.fromEntries((typeRows||[]).map(item=>[item.id,item]));
      }
      const byPerson={};
      for(const row of earnedRows||[]){
        const other=row.member_low===uid?row.member_high:row.member_low;
        const item=typeMap[row.heart_type_id];
        if(item)(byPerson[other]??=[]).push({...item,level:row.friendship_level,earned_at:row.earned_at});
      }
      setSharedCollectibles(byPerson);
    } else { setProfiles({}); setMemberProfiles({}); setFriendshipProgress({}); setSharedCollectibles({}); }
    setConversations((chatResult.data||[]).map(c=>({...c,memberIds:(c.skycall_chat_members||[]).map(m=>m.user_id)})));
  },[uid]);

  useEffect(()=>{refresh().catch(e=>setNotice(e.message||'Could not load private chat.'));},[refresh]);

  // Temporary tester chat: message bodies are plaintext and are explicitly marked is_temporary.
  // RLS only exposes these rows to authenticated members of the conversation.
  useEffect(()=>{
    if(!active?.id){
      setMessages([]);
      setMessagesLoading(false);
      return;
    }
    let alive=true;
    setMessages([]);
    setMessagesLoading(true);
    const loadMessages=async()=>{
      try {
        const {data,error}=await supabase.from('skycall_chat_messages')
          .select('id,conversation_id,sender_id,body,created_at,is_temporary')
          .eq('conversation_id',active.id).eq('is_temporary',true)
          .order('created_at',{ascending:true}).limit(200);
        if(error)throw error;
        if(alive)setMessages(current=>mergeMessagesById(data||[],current));
      } catch(error) {
        if(alive)setNotice(error.message||'Could not load messages.');
      } finally {
        if(alive)setMessagesLoading(false);
      }
    };
    loadMessages();
    const channel=supabase.channel('skycall-temp-chat-'+active.id)
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'skycall_chat_messages',filter:'conversation_id=eq.'+active.id},payload=>{
        const message=payload.new;
        if(!message?.is_temporary)return;
        setMessages(current=>mergeMessagesById(current,[message]));
        // Coalesce bursts of incoming messages so friendship data is not
        // reloaded once for every individual realtime event.
        if(active.kind==='direct'){
          if(refreshTimer.current)window.clearTimeout(refreshTimer.current);
          refreshTimer.current=window.setTimeout(()=>{
            if(alive)refresh().catch(e=>setNotice(e.message||'Could not refresh friendship progress.'));
          },700);
        }
      }).subscribe(status=>{
        if(!alive)return;
        if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'){
          setNotice('Chat connection interrupted. SkyCall will try to reconnect.');
        }
      });
    return ()=>{
      alive=false;
      if(refreshTimer.current)window.clearTimeout(refreshTimer.current);
      refreshTimer.current=null;
      supabase.removeChannel(channel);
    };
  },[active?.id,active?.kind,refresh]);

  const personLabel=id=>memberProfiles[id]?.display_name||profiles[id]||('SkyCall member '+String(id||'').slice(0,5).toUpperCase());
  const personAvatar=id=>memberProfiles[id]?.avatar_url||'';
  const personStatus=id=>memberProfiles[id]?.status||'';
  const friendshipLevel=count=>count>=1000?{level:8,name:'Always in Good Company'}:count>=600?{level:7,name:'A Familiar Home'}:count>=300?{level:6,name:'Dear to Me'}:count>=150?{level:5,name:'Close Companions'}:count>=75?{level:4,name:'Trusted Company'}:count>=30?{level:3,name:'Little Companions'}:count>=10?{level:2,name:'Friendly Company'}:count>=1?{level:1,name:'Familiar Faces'}:{level:0,name:'New Connection'};
  const personFriendship=id=>friendshipLevel(friendshipProgress[id]||0);
  const personKeepsakes=id=>sharedCollectibles[id]||[];
  const friendshipStarColors=['#b9aa9a','#b58b76','#b68c9a','#9a9bb8','#8b9d91','#c28d79','#9a8eb8','#c39b63','#b47c8e'];
  const FriendshipBadge=({level=0})=><span className="friendship-badge" title={"Friendship level "+level} aria-label={"Friendship level "+level}><Heart className="friendship-badge-heart" size={25} strokeWidth={1.45}/><Star className="friendship-badge-star" size={11} strokeWidth={1.55} style={{color:friendshipStarColors[level]||friendshipStarColors[0]}}/></span>;

  const PersonMark=({id})=><span className="chat-avatar">{personAvatar(id)?<img src={personAvatar(id)} alt="" loading="lazy" decoding="async"/>:<Users size={17}/>}</span>;
  const chatName=c=>c.kind==='group'?(c.title||'Group chat'):personLabel((c.memberIds||[]).find(id=>id!==uid));
  const sorted=useMemo(()=>[...conversations].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)),[conversations]);

  const addByCode=async e=>{
    e.preventDefault();if(!codeInput.trim()||busy)return;
    setBusy(true);setNotice('');
    try{
      const {data:connectionId,error}=await supabase.rpc('request_skycall_connection',{p_code:codeInput.trim().toUpperCase()});
      if(error)throw error;
      supabase.functions.invoke('skycall-push',{body:{action:'connection_request',connection_id:connectionId,app_path:import.meta.env.BASE_URL}}).then(({error:pushError})=>{if(pushError)console.warn('SkyCall notification could not be sent:',pushError.message);}).catch(pushError=>console.warn('SkyCall notification could not be sent:',pushError));
      setCodeInput('');setNotice('Request sent. They must accept before either of you can start a chat.');
      await refresh();
    }catch(e2){setNotice(e2.message||'Could not send the request.');}
    finally{setBusy(false);}
  };
  const answerRequest=async(id,accept)=>{
    setBusy(true);setNotice('');
    try{
      const {error}=await supabase.rpc('respond_skycall_connection',{p_connection_id:id,p_accept:accept});
      if(error)throw error;
      setNotice(accept?'Connection accepted. You can now start a private chat.':'Request declined.');
      await refresh();
    }catch(e){setNotice(e.message||'Could not update the request.');}
    finally{setBusy(false);}
  };
  const openDirect=async other=>{
    setBusy(true);setNotice('');
    try{
      const {data,error}=await supabase.rpc('create_skycall_conversation',{p_kind:'direct',p_title:null,p_member_ids:[other]});
      if(error)throw error;
      await refresh();
      const {data:row,error:rowError}=await supabase.from('skycall_chat_conversations').select('id,kind,title,created_at,skycall_chat_members(user_id)').eq('id',data).single();
      if(rowError)throw rowError;
      setActive({...row,memberIds:(row.skycall_chat_members||[]).map(m=>m.user_id)});
    }catch(e){setNotice(e.message||'Could not open the conversation.');}
    finally{setBusy(false);}
  };
  const makeGroup=async e=>{
    e.preventDefault();if(!selected.length||busy)return;
    setBusy(true);setNotice('');
    try{
      const {data,error}=await supabase.rpc('create_skycall_conversation',{p_kind:'group',p_title:groupTitle.trim()||'Our group',p_member_ids:selected});
      if(error)throw error;
      setGroupOpen(false);setSelected([]);setGroupTitle('');
      await refresh();
      const {data:row,error:rowError}=await supabase.from('skycall_chat_conversations').select('id,kind,title,created_at,skycall_chat_members(user_id)').eq('id',data).single();
      if(rowError)throw rowError;
      setActive({...row,memberIds:(row.skycall_chat_members||[]).map(m=>m.user_id)});
    }catch(e){setNotice(e.message||'Could not create the group.');}
    finally{setBusy(false);}
  };
  const copyCode=async()=>{
    try{await navigator.clipboard.writeText(code);setNotice('Your SkyCall code has been copied.');}
    catch{setNotice('Your SkyCall code is '+code);}
  };
  const sendMessage=async e=>{
    e.preventDefault();
    const body=draft.trim();
    if(!body||!active||busy)return;
    setBusy(true);setNotice('');
    try{
      const {data,error}=await supabase.from('skycall_chat_messages')
        .insert({conversation_id:active.id,sender_id:uid,body,is_temporary:true})
        .select('id,conversation_id,sender_id,body,created_at,is_temporary').single();
      if(error)throw error;
      setMessages(current=>mergeMessagesById(current,[data]));
      supabase.functions.invoke('skycall-push',{body:{action:'message',message_id:data.id,app_path:import.meta.env.BASE_URL}}).then(({error:pushError})=>{if(pushError)console.warn('SkyCall notification could not be sent:',pushError.message);}).catch(pushError=>console.warn('SkyCall notification could not be sent:',pushError));
      setDraft('');
      // The database trigger awards friendship progress and keepsakes on insert.
      // Refresh without misreporting a successfully sent message if refresh fails.
      if(active.kind==='direct') await refresh().catch(refreshError=>setNotice('Message sent, but friendship progress could not refresh: '+(refreshError.message||'Please reopen the chat.')));
    }catch(error){setNotice(error.message||'Message could not be sent.');}
    finally{setBusy(false);}
  };

  return <div className="chat-overlay" role="dialog" aria-modal="true" aria-label="SkyCall Chat">
    <section className="chat-window">
      <header className="chat-header"><div><p className="eyebrow">TEMPORARY CHAT · NOT END-TO-END ENCRYPTED</p><h2><MessageCircle size={21}/> SkyCall Chat</h2></div><button className="icon-button" onClick={onClose} aria-label="Close chat"><X/></button></header>
      {notice&&<p className="chat-notice" role="status">{notice}<button onClick={()=>setNotice('')} aria-label="Dismiss">×</button></p>}
      {!encryptionNoticeDismissed&&<div className="chat-security-warning" role="note">
        <button className="chat-security-warning-close" type="button" onClick={()=>setEncryptionNoticeDismissed(true)} aria-label="Close privacy and encryption notice" title="Close notice"><X size={16}/></button>
        <strong>Privacy &amp; encryption notice — end-to-end encryption is not yet available</strong>
        <p>We have taken practical steps to make SkyCall safer while we work towards end-to-end encryption. Access rules limit temporary messages to people in the relevant conversation, messages can only be sent under the signed-in sender's account, and normal client access cannot directly edit or delete messages. We have also tightened unnecessary database permissions and keep message contents out of push notifications.</p>
        <p>These safeguards help reduce unauthorised access, but they are not end-to-end encryption. Messages are still handled and stored by SkyCall's service infrastructure, so we cannot promise that the service or its authorised infrastructure operators are unable to access message contents. Please do not share passwords, financial details, identity documents, or other highly sensitive information in chat yet.</p>
        <p>SkyCall is currently being developed without a budget, external funding, or donations. That makes development, security work, testing, and infrastructure improvements more difficult and can slow progress. We are working within those limits and will be clear about what has and has not been implemented; limited resources do not change the privacy limitations described above.</p>
      </div>}
      {active?<><div className="chat-subhead"><button className="text-button" onClick={()=>setActive(null)}><ArrowLeft size={16}/> All chats</button><strong>{chatName(active)}</strong>{active.kind==='direct'&&<span className="chat-friendship-label"><FriendshipBadge level={personFriendship((active.memberIds||[]).find(id=>id!==uid)).level}/>{personFriendship((active.memberIds||[]).find(id=>id!==uid)).name} · Level {personFriendship((active.memberIds||[]).find(id=>id!==uid)).level}</span>}<span><ShieldCheck size={14}/> Temporary · not E2EE</span></div>
        {active.kind==='direct'&&<section className="shared-keepsakes" aria-label="Shared friendship keepsakes"><div className="shared-keepsakes-heading"><Heart size={15}/><strong>Your shared keepsakes</strong><span>{personKeepsakes((active.memberIds||[]).find(id=>id!==uid)).length}/8</span></div>{personKeepsakes((active.memberIds||[]).find(id=>id!==uid)).length===0?<p className="shared-keepsakes-empty">Your first little keepsake will appear here when you reach Familiar Faces.</p>:<div className="shared-keepsakes-list">{personKeepsakes((active.memberIds||[]).find(id=>id!==uid)).map(item=><article className="shared-keepsake" key={item.level}><Heart size={25} strokeWidth={1.35} style={{color:item.color}}/><div><strong>{item.name}</strong><small>{item.rarity} · Level {item.level}</small><p>{item.note}</p></div><span className="keepsake-lock" title="Shared and non-tradeable">Shared</span></article>)}</div>}<p className="keepsake-footnote">These are fixed keepsakes earned together. They belong to this connection and cannot be gifted, traded, or transferred.</p></section>}
        <div className="chat-messages" aria-live="polite" aria-busy={messagesLoading}>
          {messagesLoading?<div className="chat-loading" role="status">Loading messages…</div>:messages.length===0?<div className="chat-encryption-hold"><MessageCircle size={26}/><strong>No messages yet</strong><p>Send a message to start the conversation. Remember that temporary messages are not end-to-end encrypted.</p></div>:messages.map(message=><article key={message.id} className={'chat-bubble '+(message.sender_id===uid?'mine':'theirs')}><p>{message.body}</p><time>{message.sender_id===uid?'You':'Member'} · {new Date(message.created_at).toLocaleString()}</time></article>)}
        </div>
        <form className="chat-compose" onSubmit={sendMessage}><input value={draft} onChange={e=>setDraft(e.target.value)} maxLength={4000} placeholder="Write a temporary message…" aria-label="Message" autoComplete="off"/><button className="primary" disabled={!draft.trim()||busy} aria-label="Send message"><Send size={17}/></button></form>
      </>:<div className="chat-body">
        <section className="chat-code-card"><div><p className="eyebrow">YOUR PERSONAL ACCOUNT CODE</p><strong>{code||'Preparing your code…'}</strong><p>Share this code to receive a connection request. Your email address is not shared.</p></div><button className="secondary" onClick={copyCode} disabled={!code}><Copy size={15}/> Copy</button></section>
        <form className="chat-add-form" onSubmit={addByCode}><input value={codeInput} onChange={e=>setCodeInput(e.target.value)} placeholder="Enter a SkyCall account code" aria-label="SkyCall account code"/><button className="primary" disabled={!codeInput.trim()||busy}><Plus size={16}/> Connect</button></form>
        {requests.length>0&&<section className="chat-section"><h3>Connection requests</h3>{requests.map(r=><div className="chat-person" key={r.id}><span>Someone wants to connect with you</span><div><button className="primary" disabled={busy} onClick={()=>answerRequest(r.id,true)}><Check size={14}/> Accept</button><button className="secondary" disabled={busy} onClick={()=>answerRequest(r.id,false)}>Decline</button></div></div>)}</section>}
        <section className="chat-section"><div className="chat-section-head"><h3>Your connections</h3><button className="secondary" disabled={!connections.length} onClick={()=>setGroupOpen(true)}><Users size={15}/> New group</button></div>
          {connections.length===0?<p className="chat-empty">No connections yet. Exchange SkyCall codes to get started.</p>:connections.map(c=><div className="chat-person" key={c.id}><div className="chat-person-identity"><PersonMark id={c.other}/><span><strong>{personLabel(c.other)}</strong><small className="friendship-level-row"><FriendshipBadge level={personFriendship(c.other).level}/><span>{personFriendship(c.other).name}{personFriendship(c.other).level>0?' · Level '+personFriendship(c.other).level:''}</span></small><small className="keepsake-count"><Heart size={11}/> {personKeepsakes(c.other).length} shared keepsake{personKeepsakes(c.other).length===1?'':'s'}</small>{personStatus(c.other)&&<small>{personStatus(c.other)}</small>}</span></div><button className="primary" disabled={busy} onClick={()=>openDirect(c.other)}><MessageCircle size={15}/> Message</button></div>)}
        </section>
        <section className="chat-section"><h3>Your conversations</h3>{sorted.length===0?<p className="chat-empty">Your private and group chats will appear here.</p>:sorted.map(c=><button className="chat-list-item" key={c.id} onClick={()=>setActive(c)}>{c.kind==='group'?<span className="chat-avatar"><Users size={17}/></span>:<PersonMark id={(c.memberIds||[]).find(id=>id!==uid)}/>}<span><strong>{chatName(c)}</strong><small>{c.kind==='group'?(c.memberIds.length+' members'):<><FriendshipBadge level={personFriendship((c.memberIds||[]).find(id=>id!==uid)).level}/>{personFriendship((c.memberIds||[]).find(id=>id!==uid)).name+' · Level '+personFriendship((c.memberIds||[]).find(id=>id!==uid)).level}</>}</small></span><span className="chat-chevron">›</span></button>)}</section>
      </div>}
      {groupOpen&&<div className="chat-group-backdrop"><form className="chat-group-dialog" onSubmit={makeGroup}><div className="chat-section-head"><h3>Create a group chat</h3><button type="button" className="icon-button" onClick={()=>setGroupOpen(false)} aria-label="Close"><X size={18}/></button></div><label>Group name<input value={groupTitle} onChange={e=>setGroupTitle(e.target.value)} maxLength={60} placeholder="Our little group"/></label><p className="chat-group-help">Choose up to 9 accepted connections. Only selected members can read the group.</p>{connections.map(c=><label className="chat-check" key={c.id}><input type="checkbox" checked={selected.includes(c.other)} onChange={e=>setSelected(old=>e.target.checked?[...old,c.other]:old.filter(x=>x!==c.other))}/>{personLabel(c.other)}</label>)}<button className="primary" disabled={!selected.length||busy}>Create group</button></form></div>}
    </section>
  </div>;
}

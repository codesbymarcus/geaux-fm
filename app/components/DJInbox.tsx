"use client";
import { useEffect, useState, useRef } from "react";
import { supabase } from "../lib/supabase";

const BRAND = "#0097A7";

type Conversation = {
  id: string;
  other_user: { id: string; stage_name: string; avatar_url: string | null };
  last_message: string;
  last_message_at: string;
  unread: number;
};

type Message = {
  id: string;
  sender_id: string;
  text: string;
  read: boolean;
  created_at: string;
};

export default function DJInbox({ djId }: { djId: string }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvo, setActiveConvo] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMsg, setNewMsg] = useState("");
  const [sending, setSending] = useState(false);
  const [searchMode, setSearchMode] = useState(false);
  const [djSearch, setDjSearch] = useState("");
  const [djResults, setDjResults] = useState<{id: string; stage_name: string; avatar_url: string | null}[]>([]);
  const [searching, setSearching] = useState(false);
  const [otherUser, setOtherUser] = useState<{id: string; stage_name: string; avatar_url: string | null} | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Load conversations
  useEffect(() => {
    loadConversations();
  }, [djId]);

  const loadConversations = async () => {
    const { data: parts } = await supabase
      .from("conversation_participants")
      .select("conversation_id")
      .eq("user_id", djId);
    if (!parts || parts.length === 0) return;

    const convoIds = parts.map(p => p.conversation_id);
    const convos: Conversation[] = [];

    for (const cid of convoIds) {
      const { data: otherParts } = await supabase
        .from("conversation_participants")
        .select("user_id")
        .eq("conversation_id", cid)
        .neq("user_id", djId);
      if (!otherParts || otherParts.length === 0) continue;

      const otherId = otherParts[0].user_id;
      const { data: dj } = await supabase.from("djs").select("id, stage_name, avatar_url").eq("id", otherId).single();
      if (!dj) continue;

      const { data: lastMsg } = await supabase
        .from("messages")
        .select("text, created_at")
        .eq("conversation_id", cid)
        .order("created_at", { ascending: false })
        .limit(1);

      const { count } = await supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("conversation_id", cid)
        .eq("read", false)
        .neq("sender_id", djId);

      convos.push({
        id: cid,
        other_user: dj,
        last_message: lastMsg?.[0]?.text || "",
        last_message_at: lastMsg?.[0]?.created_at || "",
        unread: count || 0,
      });
    }

    convos.sort((a, b) => new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime());
    setConversations(convos);
  };

  // Load messages for active conversation
  useEffect(() => {
    if (!activeConvo) return;
    const loadMsgs = async () => {
      const { data } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", activeConvo)
        .order("created_at", { ascending: true });
      if (data) setMessages(data);

      await supabase
        .from("messages")
        .update({ read: true })
        .eq("conversation_id", activeConvo)
        .neq("sender_id", djId)
        .eq("read", false);
    };
    loadMsgs();

    const channel = supabase
      .channel("msgs-" + activeConvo)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: "conversation_id=eq." + activeConvo }, (payload) => {
        const msg = payload.new as Message;
        setMessages(prev => [...prev, msg]);
        if (msg.sender_id !== djId) {
          supabase.from("messages").update({ read: true }).eq("id", msg.id);
        }
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [activeConvo, djId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async () => {
    if (!newMsg.trim() || !activeConvo) return;
    setSending(true);
    const msgText = newMsg.trim();
    await supabase.from("messages").insert({
      conversation_id: activeConvo,
      sender_id: djId,
      text: msgText,
    });
    fetch("/api/push/dm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversation_id: activeConvo, sender_id: djId, text: msgText }),
    }).catch(() => {});
    setNewMsg("");
    setSending(false);
    inputRef.current?.focus();
  };

  const searchDJs = async (q: string) => {
    setDjSearch(q);
    if (q.trim().length < 2) { setDjResults([]); return; }
    setSearching(true);
    const { data } = await supabase
      .from("djs")
      .select("id, stage_name, avatar_url")
      .neq("id", djId)
      .ilike("stage_name", "%" + q.trim() + "%")
      .limit(10);
    setDjResults(data || []);
    setSearching(false);
  };

  const [dmError, setDmError] = useState("");
  const [starting, setStarting] = useState(false);

  const startConversation = async (otherDj: {id: string; stage_name: string; avatar_url: string | null}) => {
    setDmError("");
    setStarting(true);
    const existing = conversations.find(c => c.other_user.id === otherDj.id);
    if (existing) {
      setActiveConvo(existing.id);
      setOtherUser(existing.other_user);
      setSearchMode(false);
      setDjSearch("");
      setDjResults([]);
      setStarting(false);
      return;
    }

    const { data: convo, error: convoErr } = await supabase.from("conversations").insert({}).select().single();
    if (convoErr || !convo) { setDmError("Could not create conversation: " + (convoErr?.message || "unknown")); setStarting(false); return; }

    const { error: p1Err } = await supabase.from("conversation_participants").insert({ conversation_id: convo.id, user_id: djId });
    if (p1Err) { setDmError("Could not join conversation: " + p1Err.message); setStarting(false); return; }

    const { error: p2Err } = await supabase.from("conversation_participants").insert({ conversation_id: convo.id, user_id: otherDj.id });
    if (p2Err) { setDmError("Could not add DJ: " + p2Err.message); setStarting(false); return; }

    setOtherUser(otherDj);
    setActiveConvo(convo.id);
    setSearchMode(false);
    setDjSearch("");
    setDjResults([]);
    setStarting(false);
    await loadConversations();
  };

  const formatTime = (dateStr: string) => {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    if (diff < 60000) return "now";
    if (diff < 3600000) return Math.floor(diff / 60000) + "m";
    if (diff < 86400000) return Math.floor(diff / 3600000) + "h";
    if (diff < 604800000) return Math.floor(diff / 86400000) + "d";
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  // Chat view
  if (activeConvo && otherUser) {
    return (
      <div className="flex flex-col fixed inset-0 bg-black z-20" style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}>
        {/* Header */}
        <div className="flex items-center gap-3 p-4 border-b border-white/5">
          <button onClick={() => { setActiveConvo(null); setOtherUser(null); loadConversations(); }} className="text-xs" style={{ color: BRAND }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          {otherUser.avatar_url ? (
            <img src={otherUser.avatar_url} alt="" className="w-8 h-8 rounded-full object-cover" />
          ) : (
            <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: "rgba(0,151,167,0.15)" }}>
              <span className="text-xs font-bold" style={{ color: BRAND }}>{otherUser.stage_name[0]}</span>
            </div>
          )}
          <p className="text-sm font-bold text-white">{otherUser.stage_name}</p>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2 flex flex-col justify-end">
          {messages.length === 0 && <p className="text-xs text-gray-600 text-center py-8">Start the conversation</p>}
          {messages.map(m => (
            <div key={m.id} className={"flex " + (m.sender_id === djId ? "justify-end" : "justify-start")}>
              <div className="max-w-[75%] px-3.5 py-2.5 rounded-2xl" style={{
                background: m.sender_id === djId ? BRAND : "rgba(255,255,255,0.08)",
                borderBottomRightRadius: m.sender_id === djId ? 4 : 16,
                borderBottomLeftRadius: m.sender_id === djId ? 16 : 4,
              }}>
                <p className="text-xs text-white">{m.text}</p>
                <p className="text-[9px] mt-1" style={{ color: m.sender_id === djId ? "rgba(255,255,255,0.5)" : "rgba(255,255,255,0.3)" }}>{formatTime(m.created_at)}</p>
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="flex gap-2 p-4 border-t border-white/5" style={{ paddingBottom: "env(safe-area-inset-bottom, 16px)" }}>
          <input ref={inputRef} type="text" value={newMsg} onChange={e => setNewMsg(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
            placeholder="Type a message..."
            className="flex-1 bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
          <button onClick={sendMessage} disabled={!newMsg.trim() || sending}
            className="px-5 py-3 rounded-xl font-black text-xs tracking-widest uppercase disabled:opacity-30 transition" style={{ background: BRAND, color: "white" }}>
            {sending ? "..." : "Send"}
          </button>
        </div>
      </div>
    );
  }

  // Search view
  if (searchMode) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <button onClick={() => { setSearchMode(false); setDjSearch(""); setDjResults([]); }} className="text-xs" style={{ color: BRAND }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <p className="text-sm font-bold text-white">New Message</p>
        </div>
        <input type="text" value={djSearch} onChange={e => searchDJs(e.target.value)}
          placeholder="Search DJs by name..."
          autoFocus
          className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/25 transition" />
        {searching && <p className="text-xs text-gray-500 text-center">Searching...</p>}
        {djResults.map(dj => (
          <button key={dj.id} onClick={() => startConversation(dj)}
            className="w-full flex items-center gap-3 p-3 rounded-xl transition" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
            {dj.avatar_url ? (
              <img src={dj.avatar_url} alt="" className="w-10 h-10 rounded-full object-cover" />
            ) : (
              <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: "rgba(0,151,167,0.15)" }}>
                <span className="text-sm font-bold" style={{ color: BRAND }}>{dj.stage_name[0]}</span>
              </div>
            )}
            <p className="text-sm font-bold text-white">{dj.stage_name}</p>
          </button>
        ))}
        {dmError && <p className="text-xs text-red-400 text-center py-2">{dmError}</p>}
        {starting && <p className="text-xs text-center py-2" style={{ color: BRAND }}>Starting conversation...</p>}
        {djSearch.length >= 2 && !searching && djResults.length === 0 && (
          <p className="text-xs text-gray-600 text-center py-4">No DJs found</p>
        )}
      </div>
    );
  }

  // Conversation list
  return (
    <div className="space-y-3">
      <button onClick={() => setSearchMode(true)}
        className="w-full py-3 rounded-xl font-black text-xs tracking-widest uppercase transition" style={{ background: "rgba(0,151,167,0.08)", border: "1px solid rgba(0,151,167,0.2)", color: BRAND }}>
        New Message
      </button>

      {conversations.length === 0 && (
        <p className="text-sm text-gray-600 text-center py-8">No messages yet. Start a conversation with another DJ.</p>
      )}

      {conversations.map(c => (
        <button key={c.id} onClick={() => { setActiveConvo(c.id); setOtherUser(c.other_user); }}
          className="w-full flex items-center gap-3 p-4 rounded-2xl transition text-left" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
          {c.other_user.avatar_url ? (
            <img src={c.other_user.avatar_url} alt="" className="w-11 h-11 rounded-full object-cover flex-shrink-0" />
          ) : (
            <div className="w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "rgba(0,151,167,0.15)" }}>
              <span className="text-sm font-bold" style={{ color: BRAND }}>{c.other_user.stage_name[0]}</span>
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-white truncate">{c.other_user.stage_name}</p>
              <span className="text-[10px] text-gray-600 flex-shrink-0">{formatTime(c.last_message_at)}</span>
            </div>
            <p className="text-xs text-gray-500 truncate">{c.last_message}</p>
          </div>
          {c.unread > 0 && (
            <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0" style={{ background: BRAND }}>
              {c.unread}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

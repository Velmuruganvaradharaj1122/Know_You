import { useEffect, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import type { AppData, ChatMessage, ChatRoom } from '../storage/types'

export interface ChatSubject { name: string; id: string; category: 'Cars' | 'Buildings' }

interface Props {
  data: AppData
  subject: ChatSubject | null
  onSend: (room: ChatRoom, body: string) => void
  onRemove: (messageId: string) => void
  onClearSubject: () => void
  onOpenCareerCity: () => void
  onOpenDevCity: () => void
  onFindObject: (message: ChatMessage) => void
  onManageData: () => void
  onEditProfile: () => void
}

const rooms: { name: ChatRoom; symbol: string; description: string }[] = [
  { name: 'General', symbol: '✳', description: 'Talk about anything in the city' },
  { name: 'Buildings', symbol: '▥', description: 'Places, homes, and construction' },
  { name: 'Cars', symbol: '◈', description: 'Vehicles and travel' },
  { name: 'Phones', symbol: '▣', description: 'Phones and devices' },
  { name: 'Properties', symbol: '⌂', description: 'Land and properties' },
  { name: 'Technology', symbol: '◇', description: 'Tools and ideas' },
  { name: 'Other', symbol: '⋯', description: 'Everything else' },
]

function timeLabel(value: string) {
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(value))
}

function dateLabel(value: string) {
  const date = new Date(value)
  const now = new Date()
  if (date.toDateString() === now.toDateString()) return 'Today'
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric' }).format(date)
}

export default function CommunityHub({ data, subject, onSend, onRemove, onClearSubject, onOpenCareerCity, onOpenDevCity, onFindObject, onManageData, onEditProfile }: Props) {
  const [room, setRoom] = useState<ChatRoom>('General')
  const [draft, setDraft] = useState('')
  const [search, setSearch] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)
  const composerRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => { if (subject) { setRoom(subject.category); composerRef.current?.focus() } }, [subject])
  const messages = data.messages.filter(message => message.room === room && `${message.body} ${message.author} ${message.cityObjectName ?? ''}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const selectedRoom = rooms.find(item => item.name === room)!
  useEffect(() => { bottomRef.current?.scrollIntoView({ block: 'end' }) }, [room, data.messages.length])

  function send(event: FormEvent) {
    event.preventDefault()
    const body = draft.trim()
    if (!body) return
    onSend(room, body)
    setDraft('')
    composerRef.current?.focus()
  }

  function chooseRoom(next: ChatRoom) { setRoom(next); setSearch(''); if (subject && next !== subject.category) onClearSubject() }
  function composerKey(event: KeyboardEvent<HTMLTextAreaElement>) { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit() } }

  return <main className="chat-page">
    <div className="chat-topline"><div><p>Know You community</p><h1>Community chat</h1></div><div className="chat-topline-actions"><span className="chat-local-state"><span /> Stored in this browser</span><button onClick={onOpenCareerCity}>Career City ↗</button><button className="secondary-top-btn" onClick={onOpenDevCity}>Dev City ↗</button></div></div>
    <div className="chat-layout">
      <aside className="chat-sidebar">
        <div className="chat-sidebar-title"><h2>Rooms</h2><span>{rooms.length}</span></div>
        <nav className="chat-room-list" aria-label="Chat rooms">{rooms.map(item => { const count = data.messages.filter(message => message.room === item.name).length; return <button key={item.name} className={`chat-room ${room === item.name ? 'selected' : ''}`} onClick={() => chooseRoom(item.name)} aria-current={room === item.name ? 'page' : undefined}><span className="chat-room-symbol">{item.symbol}</span><span className="chat-room-copy"><strong>{item.name}</strong><small>{count ? `${count} ${count === 1 ? 'message' : 'messages'}` : item.description}</small></span></button> })}</nav>
        <div className="chat-sidebar-bottom"><div className="chat-city-symbol">⌂</div><h3>Profile cities</h3><p>Explore your LinkedIn network in Career City or GitHub activity in Dev City.</p><div className="chat-city-links"><button onClick={onOpenCareerCity}>Career City</button> · <button onClick={onOpenDevCity}>Dev City</button></div></div>
      </aside>
      <section className="chat-main" aria-label={`${room} chat`}>
        <header className="chat-room-header"><div className="chat-room-header-icon">{selectedRoom.symbol}</div><div><h2>{room}</h2><p>{selectedRoom.description}</p></div><button className="chat-search-toggle" onClick={() => document.getElementById('chat-search')?.focus()} aria-label="Search messages">⌕</button></header>
        <div className="chat-search-row"><span aria-hidden="true">⌕</span><label className="sr-only" htmlFor="chat-search">Search messages in {room}</label><input id="chat-search" value={search} onChange={event => setSearch(event.target.value)} placeholder={`Search ${room.toLowerCase()} messages`} />{search && <button onClick={() => setSearch('')} aria-label="Clear search">×</button>}</div>
        <div className="chat-stream" role="log" aria-live="polite" aria-label={`${room} messages`}>
          <div className="chat-date-chip">{messages.length ? dateLabel(messages[0].createdAt) : 'Start here'}</div>
          {messages.length ? messages.map((message, index) => { const mine = message.local ?? message.author === (data.profile.name.trim() || 'You'); const prior = messages[index - 1]; const showAuthor = !prior || prior.author !== message.author || new Date(message.createdAt).getTime() - new Date(prior.createdAt).getTime() > 300000; return <article key={message.id} className={`chat-message ${mine ? 'mine' : ''}`}>
            {!mine && <div className="chat-message-avatar" aria-hidden="true">{message.author[0]?.toUpperCase() || '?'}</div>}
            <div className="chat-bubble-wrap">{showAuthor && <div className="chat-message-by"><strong>{mine ? 'You' : message.author}</strong><time dateTime={message.createdAt}>{timeLabel(message.createdAt)}</time></div>}<div className="chat-bubble">{message.cityObjectName && <button className="chat-object-chip" onClick={() => onFindObject(message)}>⌖ {message.cityObjectName}</button>}<p>{message.body}</p></div>{mine && <button className="chat-remove" onClick={() => onRemove(message.id)} aria-label={`Delete message from ${timeLabel(message.createdAt)}`}>Delete</button>}</div>
          </article> }) : <div className="chat-empty"><span>✳</span><h3>{search ? 'No matching messages' : `Welcome to ${room}`}</h3><p>{search ? 'Try another word.' : `Write the first message in ${room}. Your conversation will appear here.`}</p></div>}
          <div ref={bottomRef} />
        </div>
        {subject && <div className="chat-context"><span>⌖ Discussing <strong>{subject.name}</strong></span><button onClick={onClearSubject} aria-label="Remove city object">×</button></div>}
        <form className="chat-composer" onSubmit={send}><label className="sr-only" htmlFor="chat-message">Write a message</label><textarea ref={composerRef} id="chat-message" rows={2} maxLength={4000} value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={composerKey} placeholder={`Message ${room}…`} /><button type="submit" disabled={!draft.trim()} aria-label="Send message">Send <span aria-hidden="true">➤</span></button><small>Enter to send · Shift+Enter for a new line</small></form>
      </section>
      <aside className="chat-info"><div className="chat-info-icon">{selectedRoom.symbol}</div><h2>{room} room</h2><p>{selectedRoom.description}. Use this space to keep questions, answers, and experiences together.</p><div className="chat-info-divider" /><h3>About this phase</h3><p>Messages are saved only in your browser. People on other devices cannot see them yet.</p><button onClick={onManageData}>Export or import data</button><div className="chat-info-divider" /><h3>Your identity</h3><p>Messages are shown as <strong>{data.profile.name.trim() || 'You'}</strong>.</p><button onClick={onEditProfile}>Edit display name</button></aside>
    </div>
  </main>
}

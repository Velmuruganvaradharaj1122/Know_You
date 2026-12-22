import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { AppData, ChatMessage, ChatRoom } from '../storage/types'
import { loadData, saveData } from '../storage/db'
import { downloadBackup, parseBackup } from '../storage/backup'
import CommunityHub from '../community/CommunityHub'
import type { ChatSubject } from '../community/CommunityHub'
import type { Selection } from '../city/scene/CityScene'
import ProfileDialog from '../profile/ProfileDialog'

type View = 'community' | 'city'
const CitySimulator = lazy(() => import('../city/CitySimulator'))
type Notice = { message: string; kind: 'success' | 'error' }

export default function App() {
  const [data, setData] = useState<AppData | null>(null)
  const [view, setView] = useState<View>('community')
  const [notice, setNotice] = useState<Notice | null>(null)
  const [chatSubject, setChatSubject] = useState<ChatSubject | null>(null)
  const [cityFocus, setCityFocus] = useState<Selection>(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [savedName, setSavedName] = useState('')
  const [loadError, setLoadError] = useState('')
  const saveQueue = useRef(Promise.resolve())

  useEffect(() => {
    loadData().then(result => { setData(result); setSavedName(result.profile.name) }).catch(() => setLoadError('Browser storage is unavailable. Check your browser settings and reload the page.'))
  }, [])

  useEffect(() => {
    if (!data) return
    saveQueue.current = saveQueue.current.catch(() => undefined).then(() => saveData(data)).catch(() => {
      setNotice({ message: 'Your changes could not be saved. Export a backup and check browser storage.', kind: 'error' })
    })
  }, [data])

  function flash(message: string, kind: Notice['kind'] = 'success') { setNotice({ message, kind }) }
  function update(recipe: (current: AppData) => AppData) { setData(current => current ? recipe(current) : current) }

  function sendMessage(room: ChatRoom, body: string) {
    const message: ChatMessage = {
      id: crypto.randomUUID(), room, body, author: data?.profile.name.trim() || 'You', createdAt: new Date().toISOString(), local: true,
      cityObjectId: chatSubject?.id, cityObjectName: chatSubject?.name, cityObjectType: chatSubject?.category === 'Cars' ? 'car' : chatSubject ? 'building' : undefined,
    }
    update(current => ({ ...current, messages: [...current.messages, message] }))
    setChatSubject(null)
  }

  function removeMessage(messageId: string) {
    if (!confirm('Delete this message from this browser?')) return
    update(current => ({ ...current, messages: current.messages.filter(message => message.id !== messageId) }))
    flash('Message deleted.')
  }

  async function importFile(file: File | undefined) {
    if (!file) return
    try {
      const incoming = parseBackup(await file.text())
      if (!confirm('Importing this backup replaces all Know You data saved on this device. Continue?')) return
      setData(incoming); setSavedName(incoming.profile.name); setCityFocus(null); setChatSubject(null)
      flash('Backup imported. Your city and messages are now on this device.')
    } catch (error) { flash(error instanceof Error ? error.message : 'The backup could not be imported.', 'error') }
  }

  if (loadError) return <div className="startup-error"><h1>Know You</h1><p>{loadError}</p><button onClick={() => location.reload()}>Reload</button></div>
  if (!data) return <div className="startup-error"><h1>Know You</h1><p>Opening your space…</p></div>

  return <div className="app-shell">
    <header className="site-header">
      <button className="brand" onClick={() => setView('community')} aria-label="Know You home"><span className="brand-mark" aria-hidden="true">k<span>·</span>y</span><span>Know You</span></button>
      <nav className="primary-nav" aria-label="Main navigation"><button className={view === 'community' ? 'active' : ''} onClick={() => setView('community')}>Community Chat</button><button className={view === 'city' ? 'active' : ''} onClick={() => { setView('city'); setCityFocus(null) }}>Know You City</button></nav>
      <button className="profile-button" onClick={() => setProfileOpen(true)}><span className="avatar">{(data.profile.name.trim()[0] || 'Y').toUpperCase()}</span><span>{data.profile.name.trim() || 'Your profile'}</span></button>
    </header>

    {view === 'community' ? <CommunityHub data={data} subject={chatSubject} onSend={sendMessage} onRemove={removeMessage} onClearSubject={() => setChatSubject(null)} onOpenCity={() => { setView('city'); setCityFocus(null) }} onFindObject={message => { if (!message.cityObjectId || !message.cityObjectType) return; setCityFocus({ type: message.cityObjectType, id: message.cityObjectId }); setView('city') }} onManageData={() => setProfileOpen(true)} onEditProfile={() => setProfileOpen(true)} /> : <Suspense fallback={<div className="startup-error"><h1>Know You City</h1><p>Loading your city…</p></div>}><CitySimulator data={data} focus={cityFocus} onUpdate={update} onNotify={flash} onAskAbout={(name, id, category) => { setChatSubject({ name, id, category }); setView('community') }} /></Suspense>}

    {view === 'city' && <footer><span>Know You</span><span>Your city and knowledge, kept close.</span></footer>}
    {notice && <div className={`toast ${notice.kind}`} role="status">{notice.message}<button onClick={() => setNotice(null)} aria-label="Dismiss message">×</button></div>}
    {profileOpen && <ProfileDialog name={savedName} onNameChange={setSavedName} onSaveName={() => { update(current => ({ ...current, profile: { name: savedName.trim() } })); flash('Profile saved.') }} onExport={() => downloadBackup(data)} onImport={importFile} onClose={() => setProfileOpen(false)} />}
  </div>
}

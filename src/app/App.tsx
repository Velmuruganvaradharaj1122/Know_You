import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { AppData, ChatMessage, ChatRoom } from '../storage/types'
import { loadData, saveData } from '../storage/db'
import { CAREER_CACHE_KEY, DEV_CACHE_KEY, readCache, writeCache } from '../storage/cityCache'
import { downloadBackup, parseBackupWithCities } from '../storage/backup'
import type { CareerCitySource } from '../career-city/generation/generateCareerCity'
import type { GitHubCityData } from '../dev-city/api/githubClient'
import CommunityHub from '../community/CommunityHub'
import type { ChatSubject } from '../community/CommunityHub'
import ProfileDialog from '../profile/ProfileDialog'

type View = 'community' | 'career' | 'dev'
type Notice = { message: string; kind: 'success' | 'error' }

const CareerCityView = lazy(() => import('../career-city/components/CareerCityView'))
const DevCityView = lazy(() => import('../dev-city/components/DevCityView'))

export default function App() {
  const [data, setData] = useState<AppData | null>(null)
  const [view, setView] = useState<View>('community')
  const [notice, setNotice] = useState<Notice | null>(null)
  const [chatSubject, setChatSubject] = useState<ChatSubject | null>(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [savedName, setSavedName] = useState('')
  const [loadError, setLoadError] = useState('')
  const [cityEpoch, setCityEpoch] = useState(0)
  const saveQueue = useRef(Promise.resolve())

  useEffect(() => {
    loadData()
      .then(result => {
        setData(result)
        setSavedName(result.profile.name)
      })
      .catch(() =>
        setLoadError('Browser storage is unavailable. Check your browser settings and reload the page.'),
      )
  }, [])

  useEffect(() => {
    if (!data) return
    saveQueue.current = saveQueue.current
      .catch(() => undefined)
      .then(() => saveData(data))
      .catch(() => {
        setNotice({
          message: 'Your changes could not be saved. Export a backup and check browser storage.',
          kind: 'error',
        })
      })
  }, [data])

  function flash(message: string, kind: Notice['kind'] = 'success') {
    setNotice({ message, kind })
  }

  function update(recipe: (current: AppData) => AppData) {
    setData(current => (current ? recipe(current) : current))
  }

  function sendMessage(room: ChatRoom, body: string) {
    const message: ChatMessage = {
      id: crypto.randomUUID(),
      room,
      body,
      author: data?.profile.name.trim() || 'You',
      createdAt: new Date().toISOString(),
      local: true,
      cityObjectId: chatSubject?.id,
      cityObjectName: chatSubject?.name,
      cityObjectType: chatSubject?.category === 'Cars' ? 'car' : chatSubject ? 'building' : undefined,
    }
    update(current => ({ ...current, messages: [...current.messages, message] }))
    setChatSubject(null)
  }

  function removeMessage(messageId: string) {
    if (!confirm('Delete this message from this browser?')) return
    update(current => ({ ...current, messages: current.messages.filter(message => message.id !== messageId) }))
    flash('Message deleted.')
  }

  function handleFindLegacyObject(message: ChatMessage) {
    if (!message.cityObjectName) return
    flash(`"${message.cityObjectName}" came from an earlier city layout.`, 'success')
  }

  async function exportBackup() {
    try {
      const [careerCity, devCity] = await Promise.all([
        readCache<CareerCitySource>(CAREER_CACHE_KEY),
        readCache<GitHubCityData>(DEV_CACHE_KEY),
      ])
      downloadBackup(data!, { careerCity, devCity })
    } catch {
      downloadBackup(data!)
    }
  }

  async function importFile(file: File | undefined) {
    if (!file) return
    try {
      const incoming = parseBackupWithCities(await file.text())
      if (!confirm('Importing this backup replaces all Know You data saved on this device. Continue?')) return
      setData(incoming.data)
      setSavedName(incoming.data.profile.name)
      setChatSubject(null)
      if (incoming.careerCity !== undefined) {
        if (incoming.careerCity) await writeCache(CAREER_CACHE_KEY, incoming.careerCity)
      }
      if (incoming.devCity !== undefined) {
        if (incoming.devCity) await writeCache(DEV_CACHE_KEY, incoming.devCity)
      }
      if (incoming.careerCity || incoming.devCity) setCityEpoch(v => v + 1)
      flash('Backup imported. Your community messages and cities are now on this device.')
    } catch (error) {
      flash(error instanceof Error ? error.message : 'The backup could not be imported.', 'error')
    }
  }

  if (loadError) {
    return (
      <div className="startup-error">
        <h1>Know You</h1>
        <p>{loadError}</p>
        <button onClick={() => location.reload()}>Reload</button>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="startup-error">
        <h1>Know You</h1>
        <p>Opening your space…</p>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <button className="brand" onClick={() => setView('community')} aria-label="Know You home">
          <span className="brand-mark" aria-hidden="true">
            k<span>·</span>y
          </span>
          <span>Know You</span>
        </button>
        <nav className="primary-nav" aria-label="Main navigation">
          <button
            className={view === 'community' ? 'active' : ''}
            onClick={() => setView('community')}
          >
            Community Chat
          </button>
          <button
            className={view === 'career' ? 'active' : ''}
            onClick={() => setView('career')}
          >
            Career City
          </button>
          <button
            className={view === 'dev' ? 'active' : ''}
            onClick={() => setView('dev')}
          >
            Dev City
          </button>
        </nav>
        <button className="profile-button" onClick={() => setProfileOpen(true)}>
          <span className="avatar">{(data.profile.name.trim()[0] || 'Y').toUpperCase()}</span>
          <span>{data.profile.name.trim() || 'Your profile'}</span>
        </button>
      </header>

      {view === 'community' && (
        <CommunityHub
          data={data}
          subject={chatSubject}
          onSend={sendMessage}
          onRemove={removeMessage}
          onClearSubject={() => setChatSubject(null)}
          onOpenCareerCity={() => setView('career')}
          onOpenDevCity={() => setView('dev')}
          onFindObject={handleFindLegacyObject}
          onManageData={() => setProfileOpen(true)}
          onEditProfile={() => setProfileOpen(true)}
        />
      )}

      {view === 'career' && (
        <Suspense
          fallback={
            <div className="startup-error">
              <h1>Career City</h1>
              <p>Loading 3D engine…</p>
            </div>
          }
        >
          <CareerCityView key={`career-${cityEpoch}`} onNotify={flash} />
        </Suspense>
      )}

      {view === 'dev' && (
        <Suspense
          fallback={
            <div className="startup-error">
              <h1>Dev City</h1>
              <p>Loading 3D engine…</p>
            </div>
          }
        >
          <DevCityView key={`dev-${cityEpoch}`} onNotify={flash} />
        </Suspense>
      )}

      {(view === 'career' || view === 'dev') && (
        <footer>
          <span>Know You</span>
          <span>Profile-driven 3D cities, rendered locally in your browser.</span>
        </footer>
      )}

      {notice && (
        <div className={`toast ${notice.kind}`} role="status">
          {notice.message}
          <button onClick={() => setNotice(null)} aria-label="Dismiss message">
            ×
          </button>
        </div>
      )}

      {profileOpen && (
        <ProfileDialog
          name={savedName}
          onNameChange={setSavedName}
          onSaveName={() => {
            update(current => ({ ...current, profile: { name: savedName.trim() } }))
            flash('Profile saved.')
          }}
          onExport={() => void exportBackup()}
          onImport={importFile}
          onClose={() => setProfileOpen(false)}
        />
      )}
    </div>
  )
}

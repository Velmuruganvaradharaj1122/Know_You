import { useRef } from 'react'

interface Props {
  name: string
  onNameChange: (name: string) => void
  onSaveName: () => void
  onExport: () => void
  onImport: (file: File | undefined) => Promise<void>
  onClose: () => void
}

export default function ProfileDialog({ name, onNameChange, onSaveName, onExport, onImport, onClose }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)

  async function importSelected(file: File | undefined) {
    await onImport(file)
    if (fileRef.current) fileRef.current.value = ''
  }

  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className="modal profile-modal" role="dialog" aria-modal="true" aria-labelledby="profile-title">
      <div className="modal-head"><div><p className="section-context">Your space</p><h2 id="profile-title">Profile & data</h2></div><button className="icon-button" onClick={onClose} aria-label="Close">×</button></div>
      <label className="form-field">Name shown on your posts<input maxLength={40} value={name} onChange={event => onNameChange(event.target.value)} placeholder="Your name" /></label>
      <button className="button primary" onClick={onSaveName}>Save name</button>
      <div className="profile-divider"></div>
      <h3>Take your data with you</h3>
      <p>Export a backup before clearing browser data or moving from GitHub Pages to Vercel. Importing replaces the data saved in this browser.</p>
      <div className="backup-actions"><button className="button secondary" onClick={onExport}>Export backup</button><button className="button secondary" onClick={() => fileRef.current?.click()}>Import backup</button><input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={event => importSelected(event.target.files?.[0])} /></div>
    </div>
  </div>
}

import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'

const PIN_HASH_KEY = 'wisdom-manifest-pin-hash'

async function hashPin(pin: string): Promise<string> {
  const encoded = new TextEncoder().encode(`wisdom-manifest:${pin}`)
  const digest = await crypto.subtle.digest('SHA-256', encoded)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function hasManifestPin(): boolean {
  return Boolean(localStorage.getItem(PIN_HASH_KEY))
}

async function setManifestPin(pin: string): Promise<void> {
  const hash = await hashPin(pin)
  localStorage.setItem(PIN_HASH_KEY, hash)
}

function clearManifestPin(): void {
  localStorage.removeItem(PIN_HASH_KEY)
}

interface ManifestLockGateProps {
  children: (controls: {
    hasPin: boolean
    lockNow: () => void
    openPinSetup: () => void
  }) => ReactNode
}

export function ManifestLockGate({ children }: ManifestLockGateProps) {
  const [hasPin, setHasPin] = useState(() => hasManifestPin())
  const [unlocked, setUnlocked] = useState(() => !hasManifestPin())
  const [pinInput, setPinInput] = useState('')
  const [setupMode, setSetupMode] = useState(false)
  const [newPin, setNewPin] = useState('')

  async function handleUnlock() {
    const stored = localStorage.getItem(PIN_HASH_KEY)
    if (!stored) {
      setUnlocked(true)
      return
    }
    const candidate = await hashPin(pinInput.trim())
    if (candidate === stored) {
      setUnlocked(true)
      setPinInput('')
    } else {
      toast.error('Incorrect PIN')
    }
  }

  async function handleSavePin() {
    const trimmed = newPin.trim()
    if (trimmed.length < 4) {
      toast.error('Use at least 4 digits/characters')
      return
    }
    await setManifestPin(trimmed)
    setHasPin(true)
    setSetupMode(false)
    setNewPin('')
    toast.success('Private journal PIN enabled')
  }

  function handleRemovePin() {
    clearManifestPin()
    setHasPin(false)
    setUnlocked(true)
    setSetupMode(false)
    toast('Journal PIN removed')
  }

  if (!unlocked) {
    return (
      <div className="max-w-sm mx-auto my-12 rounded-[14px] border border-[#DADDD8] bg-[#FAFAFF] p-6 text-center space-y-4 surface-specular">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-[#1C1C1C]">
            Private Journal Locked
          </h2>
          <p className="text-xs text-[#575754]">
            Enter your PIN to view or write in Manifest.
          </p>
        </div>
        <input
          type="password"
          inputMode="numeric"
          value={pinInput}
          onChange={(e) => setPinInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void handleUnlock()
          }}
          placeholder="Enter PIN"
          className="w-full h-9 px-3 text-center text-sm tracking-widest rounded-[8px] bg-[#EEF0F2] border border-[#DADDD8] text-[#1C1C1C] outline-none"
        />
        <button
          type="button"
          onClick={() => void handleUnlock()}
          className="w-full h-9 text-xs font-medium rounded-[8px] bg-[#1C1C1C] text-[#FAFAFF] cursor-pointer"
        >
          Unlock Journal
        </button>
      </div>
    )
  }

  return (
    <>
      {setupMode && (
        <div className="mb-4 p-3.5 rounded-[12px] border border-[#DADDD8] bg-[#EEF0F2]/60 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <input
              type="password"
              inputMode="numeric"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder="New PIN (4+ chars)"
              className="h-8 px-2.5 text-xs rounded-[6px] bg-[#FAFAFF] border border-[#DADDD8] text-[#1C1C1C] outline-none"
            />
            <button
              type="button"
              onClick={() => void handleSavePin()}
              className="h-8 px-3 text-xs font-medium rounded-[6px] bg-[#1C1C1C] text-[#FAFAFF] cursor-pointer"
            >
              Save PIN
            </button>
            {hasPin && (
              <button
                type="button"
                onClick={handleRemovePin}
                className="h-8 px-3 text-xs rounded-[6px] bg-[#F6E5E8] text-[#BE123C] cursor-pointer"
              >
                Remove PIN
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSetupMode(false)}
            className="text-xs text-[#575754] hover:text-[#1C1C1C] cursor-pointer"
          >
            Close
          </button>
        </div>
      )}
      {children({
        hasPin,
        lockNow: () => setUnlocked(false),
        openPinSetup: () => setSetupMode((v) => !v),
      })}
    </>
  )
}

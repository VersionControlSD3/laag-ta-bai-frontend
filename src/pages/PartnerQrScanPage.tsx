import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useMe } from '@/api/hooks'
import {
  ArrowBackIcon,
  FlashOutlineIcon,
  QrCodeOutlineIcon,
  SparklesIcon,
  WalletOutlineIcon,
} from '@/components/icons/ionicons'
import { useAuth } from '@/features/auth/AuthContext'
import { formatNumber } from '@/features/mastery/progress'
import { useT } from '@/i18n'
import { extractPartnerQrToken } from '@/lib/partnerQr'
import { readJson, writeJson } from '@/lib/storage'
import { CAMERA_RATIONALE_KEY } from '@/pages/ScanPage'

type CameraState = 'prompt' | 'starting' | 'ready' | 'unavailable'

type BarcodeDetectorLike = {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>
}

type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorLike

const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-navy'
const sheetFocus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy'

function hasLiveCameraSupport() {
  return typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function'
}

function stopStream(stream: MediaStream | null, video: HTMLVideoElement | null) {
  if (stream) {
    for (const track of stream.getTracks()) track.stop()
  }
  if (video && video.srcObject) {
    video.srcObject = null
  }
}

/**
 * 38b · Partner QR Scanner (/mastery/redeem).
 * Dedicated QR-only viewfinder for scanning partner store standees and converting XP to discounts.
 */
export default function PartnerQrScanPage() {
  const navigate = useNavigate()
  const auth = useAuth()
  const me = useMe()
  const r = useT().rewards

  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const manualInputRef = useRef<HTMLInputElement>(null)

  const [cameraAccepted, setCameraAccepted] = useState(() => readJson(CAMERA_RATIONALE_KEY, false))
  const [cameraState, setCameraState] = useState<CameraState>(() =>
    !hasLiveCameraSupport() ? 'unavailable' : readJson(CAMERA_RATIONALE_KEY, false) ? 'starting' : 'prompt',
  )
  const [torchSupported, setTorchSupported] = useState(false)
  const [torchOn, setTorchOn] = useState(false)
  const [scanError, setScanError] = useState<string | null>(null)
  const [manualOpen, setManualOpen] = useState(false)
  const [manualCode, setManualCode] = useState('')
  const [manualError, setManualError] = useState<string | null>(null)

  const spendableXp =
    auth.status === 'signed-in' && me.data ? (me.data.xpBalance ?? me.data.profile.xp) : null

  const handleDecodedValue = useCallback(
    (rawValue: string) => {
      const token = extractPartnerQrToken(rawValue)
      if (!token) {
        setScanError(r.invalidQr)
        return false
      }
      setScanError(null)
      stopStream(streamRef.current, videoRef.current)
      streamRef.current = null
      navigate(`/partner/${encodeURIComponent(token)}`)
      return true
    },
    [navigate, r.invalidQr],
  )

  // Skip rationale prompt if camera permission is already granted.
  useEffect(() => {
    if (cameraAccepted || !hasLiveCameraSupport() || !navigator.permissions?.query) return
    let active = true
    navigator.permissions
      .query({ name: 'camera' as PermissionName })
      .then((status) => {
        if (active && status.state === 'granted') {
          writeJson(CAMERA_RATIONALE_KEY, true)
          setCameraAccepted(true)
          setCameraState((prev) => (prev === 'prompt' ? 'starting' : prev))
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [cameraAccepted])

  const startCamera = () => {
    if (!hasLiveCameraSupport()) {
      setCameraState('unavailable')
      return
    }
    writeJson(CAMERA_RATIONALE_KEY, true)
    setCameraAccepted(true)
    setCameraState('starting')
  }

  // Open rear camera stream for QR scanning.
  useEffect(() => {
    const video = videoRef.current
    if (!cameraAccepted) {
      stopStream(streamRef.current, video)
      streamRef.current = null
      return
    }
    const mediaDevices = navigator.mediaDevices
    if (!mediaDevices?.getUserMedia) return

    let active = true
    let cleanupEnded: (() => void) | undefined

    const open = async () => {
      let stream: MediaStream
      try {
        stream = await mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
      } catch {
        try {
          stream = await mediaDevices.getUserMedia({ video: true, audio: false })
        } catch {
          if (active) setCameraState('unavailable')
          return
        }
      }

      if (!active) {
        stopStream(stream, null)
        return
      }

      streamRef.current = stream
      const track = stream.getVideoTracks?.()[0] ?? stream.getTracks()[0]
      const capabilities =
        typeof track?.getCapabilities === 'function'
          ? (track.getCapabilities() as MediaTrackCapabilities & { torch?: boolean })
          : undefined
      if (active) setTorchSupported(Boolean(capabilities?.torch))

      const onEnded = () => {
        if (active) setCameraState('unavailable')
      }
      track?.addEventListener?.('ended', onEnded)
      cleanupEnded = () => track?.removeEventListener?.('ended', onEnded)

      if (video) {
        video.srcObject = stream
        try {
          await video.play?.()
        } catch {
          // Restricted autoplay environments keep the stream attached without throwing.
        }
      }
      if (active) setCameraState('ready')
    }

    void open()

    return () => {
      active = false
      cleanupEnded?.()
      stopStream(streamRef.current, video)
      streamRef.current = null
    }
  }, [cameraAccepted])

  // Continuous QR detection loop while live camera is ready.
  useEffect(() => {
    if (cameraState !== 'ready') return
    let active = true
    let timer: number | undefined

    const Detector = (globalThis as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector
    let detector: BarcodeDetectorLike | null = null
    if (typeof Detector === 'function') {
      try {
        detector = new Detector({ formats: ['qr_code'] })
      } catch {
        detector = null
      }
    }

    let jsQrFn: ((data: Uint8ClampedArray, width: number, height: number) => { data: string } | null) | null = null

    const tick = async () => {
      if (!active) return
      const video = videoRef.current
      if (video && video.videoWidth > 0 && video.videoHeight > 0) {
        try {
          if (detector) {
            const codes = await detector.detect(video)
            const hit = codes.find((c) => c.rawValue)?.rawValue
            if (hit && active && handleDecodedValue(hit)) return
          } else {
            if (!jsQrFn) {
              const mod = await import('jsqr')
              jsQrFn = mod.default
            }
            if (!canvasRef.current) canvasRef.current = document.createElement('canvas')
            const canvas = canvasRef.current
            canvas.width = video.videoWidth
            canvas.height = video.videoHeight
            const ctx = canvas.getContext('2d', { willReadFrequently: true })
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height)
              const code = jsQrFn(imgData.data, imgData.width, imgData.height)
              if (code?.data && active && handleDecodedValue(code.data)) return
            }
          }
        } catch {
          // Ignore single-frame decode errors and continue scanning.
        }
      }
      if (active) timer = window.setTimeout(() => void tick(), 250)
    }

    timer = window.setTimeout(() => void tick(), 250)
    return () => {
      active = false
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [cameraState, handleDecodedValue])

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks?.()[0]
    if (!track || !torchSupported) return
    const next = !torchOn
    try {
      await track.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] })
      setTorchOn(next)
    } catch {
      setTorchSupported(false)
    }
  }

  const onManualSubmit = (event: FormEvent) => {
    event.preventDefault()
    const token = extractPartnerQrToken(manualCode)
    if (!token) {
      setManualError(r.manualInvalid)
      manualInputRef.current?.focus()
      return
    }
    setManualError(null)
    navigate(`/partner/${encodeURIComponent(token)}`)
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-ivory-surface">
      <div
        data-palette="light"
        className="-mb-6 flex flex-1 flex-col bg-linear-to-b from-navy-pressed via-navy to-navy-pressed pb-6 text-on-navy"
      >
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
        <Link
          to="/mastery"
          aria-label={r.backToMastery}
          className={`flex size-12 shrink-0 items-center justify-center rounded-full bg-on-navy/10 text-on-navy transition-colors hover:bg-on-navy/20 ${focus}`}
        >
          <ArrowBackIcon size={20} />
        </Link>
        <h1 className="font-display text-lg leading-6 font-bold tracking-tight text-terracotta-light">
          {r.scannerTitle}
        </h1>
        {spendableXp !== null ? (
          <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-sage-soft px-3 py-1.5 font-mono text-xs leading-4 font-bold text-sage-deep">
            <SparklesIcon size={13} aria-hidden />
            {formatNumber(spendableXp)} XP
          </span>
        ) : (
          <span className="size-12 shrink-0" aria-hidden />
        )}
      </header>

      {/* QR Camera Viewfinder */}
      <section aria-label={r.viewfinderLabel} className="flex flex-1 flex-col px-4 pb-4">
        <div className="relative flex min-h-[21rem] flex-1 flex-col items-center justify-center overflow-hidden rounded-3xl border border-on-navy/15 bg-ink">
          <video
            ref={videoRef}
            aria-label={r.liveCameraLabel}
            playsInline
            muted
            autoPlay
            className={`absolute inset-0 size-full object-cover ${cameraState === 'ready' ? 'opacity-100' : 'opacity-0'}`}
          />

          {/* Top viewfinder pills */}
          <div className="absolute inset-x-3.5 top-3.5 z-10 flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 rounded-full bg-navy/85 px-3 py-1.5 text-xs font-semibold text-on-navy backdrop-blur-sm">
              <span className="size-2 rounded-full bg-sage" aria-hidden />
              {r.qrModeBadge}
            </span>
            {torchSupported && cameraState === 'ready' && (
              <button
                type="button"
                onClick={() => void toggleTorch()}
                aria-label={r.toggleFlash}
                aria-pressed={torchOn}
                className={`flex size-12 items-center justify-center rounded-full transition-colors ${
                  torchOn ? 'bg-terracotta-ink text-on-navy' : 'bg-navy/85 text-on-navy hover:bg-navy'
                } ${focus}`}
              >
                <FlashOutlineIcon size={20} />
              </button>
            )}
          </div>

          {cameraState === 'prompt' ? (
            <div className="relative z-10 flex max-w-xs flex-col items-center gap-3 px-6 text-center">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-terracotta text-on-navy shadow-card">
                <QrCodeOutlineIcon size={28} />
              </div>
              <h2 className="text-base font-bold text-on-navy">{r.cameraRationaleTitle}</h2>
              <p className="text-xs leading-5 text-on-navy/80">{r.cameraRationaleBody}</p>
              <button
                type="button"
                onClick={startCamera}
                className={`mt-1 flex min-h-12 items-center justify-center rounded-full bg-terracotta-ink px-6 text-sm font-bold text-on-navy shadow-sm transition-opacity active:opacity-80 ${focus}`}
              >
                {r.startCamera}
              </button>
            </div>
          ) : cameraState === 'unavailable' ? (
            <div className="relative z-10 flex max-w-xs flex-col items-center gap-3 px-6 text-center">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-on-navy/10 text-terracotta-light">
                <QrCodeOutlineIcon size={28} />
              </div>
              <p className="text-sm font-medium text-on-navy/90">{r.cameraUnavailable}</p>
            </div>
          ) : (
            <>
              {/* QR Reticle */}
              <div className="pointer-events-none relative z-10 flex size-52 items-center justify-center">
                <span className="absolute top-0 left-0 size-8 rounded-tl-2xl border-t-4 border-l-4 border-terracotta" />
                <span className="absolute top-0 right-0 size-8 rounded-tr-2xl border-t-4 border-r-4 border-terracotta" />
                <span className="absolute bottom-0 left-0 size-8 rounded-bl-2xl border-b-4 border-l-4 border-terracotta" />
                <span className="absolute right-0 bottom-0 size-8 rounded-br-2xl border-r-4 border-b-4 border-terracotta" />
                <div className="w-44 border-t-2 border-dashed border-sage/85" />
                <QrCodeOutlineIcon size={40} className="absolute text-on-navy/30" />
              </div>

              <p className="relative z-10 mt-5 rounded-full bg-ink/75 px-4 py-2 text-center text-xs font-medium text-on-navy/90 backdrop-blur-sm">
                {r.pointHint}
              </p>
            </>
          )}

          {scanError && (
            <p
              role="alert"
              className="absolute inset-x-4 bottom-4 z-20 rounded-2xl border border-danger-line bg-danger-soft px-4 py-2.5 text-center text-xs font-semibold text-danger"
            >
              {scanError}
            </p>
          )}
        </div>
      </section>
      </div>

      {/* Bottom Conversion Info & Manual Code Sheet */}
      <section className="relative z-10 flex flex-col gap-3.5 rounded-t-[2rem] bg-ivory-surface px-5 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-ink shadow-modal">
        <div className="flex items-center gap-3.5 rounded-2xl bg-sage-soft px-4 py-3.5">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-ivory-surface text-navy shadow-xs">
            <WalletOutlineIcon size={22} />
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="text-[0.6875rem] leading-4 font-bold tracking-[0.08em] text-terracotta-ink uppercase">
              {r.rateEyebrow}
            </p>
            <p className="text-sm leading-5 font-bold text-ink">{r.rateHeadline}</p>
            <p className="text-xs leading-4 text-ink-muted">{r.rateSubcopy}</p>
          </div>
        </div>

        {!manualOpen && cameraState !== 'unavailable' ? (
          <button
            type="button"
            onClick={() => {
              setManualOpen(true)
              window.setTimeout(() => manualInputRef.current?.focus(), 0)
            }}
            className={`flex min-h-12 w-full items-center justify-center rounded-2xl bg-ivory-deep px-4 text-sm font-bold text-ink transition-colors hover:bg-navy-soft ${sheetFocus}`}
          >
            {r.enterCodeManually}
          </button>
        ) : (
          <form onSubmit={onManualSubmit} className="flex flex-col gap-2.5" noValidate>
            <label htmlFor="partner-qr-code" className="text-xs font-bold text-ink">
              {r.manualTitle}
            </label>
            <div className="flex gap-2">
              <input
                ref={manualInputRef}
                id="partner-qr-code"
                type="text"
                value={manualCode}
                onChange={(e) => {
                  setManualCode(e.target.value)
                  if (manualError) setManualError(null)
                }}
                placeholder={r.manualPlaceholder}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={Boolean(manualError)}
                className={`h-12 min-w-0 flex-1 rounded-xl border bg-ivory px-3.5 font-mono text-sm text-ink placeholder:text-ink-muted ${
                  manualError ? 'border-danger' : 'border-ivory-line'
                } ${sheetFocus}`}
              />
              <button
                type="submit"
                className={`flex h-12 shrink-0 items-center justify-center rounded-xl bg-navy px-4 text-sm font-bold text-on-navy transition-colors hover:bg-navy-pressed ${sheetFocus}`}
              >
                {r.manualSubmit}
              </button>
            </div>
            {manualError && (
              <p role="alert" className="text-xs font-semibold text-danger">
                {manualError}
              </p>
            )}
            {cameraState !== 'unavailable' && (
              <button
                type="button"
                onClick={() => {
                  setManualOpen(false)
                  setManualError(null)
                }}
                className={`-ml-3 flex min-h-12 items-center self-start rounded-xl px-3 text-xs font-semibold text-ink-muted hover:text-ink ${sheetFocus}`}
              >
                {r.manualCancel}
              </button>
            )}
          </form>
        )}
      </section>
    </div>
  )
}

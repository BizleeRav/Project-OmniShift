import type { AudioOptions } from '@shared/types'
import { useTranslation } from '@renderer/i18n/useTranslation'

interface AudioOptionsPanelProps {
  options: AudioOptions
  onChange: (updater: (prev: AudioOptions) => AudioOptions) => void
}

export function AudioOptionsPanel({ options, onChange }: AudioOptionsPanelProps) {
  const { t } = useTranslation()
  const isLosslessContainer = options.format === 'wav' || options.format === 'flac'

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <label className="space-y-1.5">
        <span className="text-[12px] font-medium text-slate-300">{t.audio.format}</span>
        <select
          value={options.format}
          onChange={(e) => {
            const format = e.target.value as AudioOptions['format']
            onChange((prev) => ({
              ...prev,
              format,
              bitrate:
                format === 'wav' || format === 'flac'
                  ? 'lossless'
                  : prev.bitrate === 'lossless'
                    ? '192k'
                    : prev.bitrate
            }))
          }}
          className="w-full rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-2 text-[13px] text-slate-100 focus:outline-none focus:border-blue-500"
        >
          <option value="mp3">MP3 (.mp3)</option>
          <option value="wav">WAV Uncompressed (.wav)</option>
          <option value="flac">FLAC Lossless (.flac)</option>
          <option value="m4a">M4A / AAC (.m4a)</option>
          <option value="aac">AAC ADTS (.aac)</option>
          <option value="ogg">OGG Vorbis (.ogg)</option>
        </select>
      </label>

      <label className="space-y-1.5">
        <span className="text-[12px] font-medium text-slate-300">{t.audio.bitrate}</span>
        <select
          value={options.bitrate}
          disabled={isLosslessContainer}
          onChange={(e) =>
            onChange((prev) => ({ ...prev, bitrate: e.target.value as AudioOptions['bitrate'] }))
          }
          className="w-full rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-2 text-[13px] text-slate-100 disabled:opacity-50 focus:outline-none focus:border-blue-500"
        >
          <option value="96k">96 kbps (Compact)</option>
          <option value="128k">128 kbps (Standard)</option>
          <option value="192k">192 kbps (Recommended)</option>
          <option value="256k">256 kbps (High)</option>
          <option value="320k">320 kbps (Max MP3)</option>
          <option value="lossless">Lossless</option>
        </select>
      </label>

      <label className="space-y-1.5">
        <span className="text-[12px] font-medium text-slate-300">{t.audio.sampleRate}</span>
        <select
          value={options.sampleRate}
          onChange={(e) =>
            onChange((prev) => ({
              ...prev,
              sampleRate: e.target.value as AudioOptions['sampleRate']
            }))
          }
          className="w-full rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-2 text-[13px] text-slate-100 focus:outline-none focus:border-blue-500"
        >
          <option value="original">Original Sample Rate</option>
          <option value="44100">44.1 kHz (CD)</option>
          <option value="48000">48 kHz (Studio / Video)</option>
          <option value="96000">96 kHz (Hi-Res)</option>
        </select>
      </label>

      <label className="space-y-1.5">
        <span className="text-[12px] font-medium text-slate-300">{t.audio.channels}</span>
        <select
          value={options.channels}
          onChange={(e) =>
            onChange((prev) => ({
              ...prev,
              channels: e.target.value as AudioOptions['channels']
            }))
          }
          className="w-full rounded-lg bg-[#0F1218] border border-white/[0.1] px-3 py-2 text-[13px] text-slate-100 focus:outline-none focus:border-blue-500"
        >
          <option value="original">Original Channels</option>
          <option value="stereo">Stereo (2ch)</option>
          <option value="mono">Mono (1ch)</option>
        </select>
      </label>
    </div>
  )
}


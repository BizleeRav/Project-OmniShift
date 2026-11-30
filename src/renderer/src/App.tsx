import { useEffect } from 'react'
import { QueueDrawer } from '@renderer/components/layout/QueueDrawer'
import { Sidebar } from '@renderer/components/layout/Sidebar'
import { TitleBar } from '@renderer/components/layout/TitleBar'
import { AudioConverterPage } from '@renderer/pages/AudioConverterPage'
import { DocumentConverterPage } from '@renderer/pages/DocumentConverterPage'
import { ExtractAudioPage } from '@renderer/pages/ExtractAudioPage'
import { HistoryPage } from '@renderer/pages/HistoryPage'
import { HomePage } from '@renderer/pages/HomePage'
import { ImageConverterPage } from '@renderer/pages/ImageConverterPage'
import { SettingsPage } from '@renderer/pages/SettingsPage'
import { TranscribePage } from '@renderer/pages/TranscribePage'
import { VideoConverterPage } from '@renderer/pages/VideoConverterPage'
import { useAppStore } from '@renderer/store/useAppStore'

export function App() {
  const activeSection = useAppStore((s) => s.activeSection)
  const bootstrap = useAppStore((s) => s.bootstrap)
  const setJobs = useAppStore((s) => s.setJobs)
  const setModels = useAppStore((s) => s.setModels)
  const setUpdateState = useAppStore((s) => s.setUpdateState)
  const refreshHistory = useAppStore((s) => s.refreshHistory)
  const setActiveTranscriptJobId = useAppStore((s) => s.setActiveTranscriptJobId)

  useEffect(() => {
    void bootstrap()

    const prevStatusMap = new Map<string, string>()

    const unsubQueue = window.omnishift.onQueueUpdated((updatedJobs) => {
      setJobs(updatedJobs)
      let shouldRefreshHistory = false
      for (const job of updatedJobs) {
        const prev = prevStatusMap.get(job.id)
        if (prev !== job.status) {
          prevStatusMap.set(job.id, job.status)
          if (job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled') {
            shouldRefreshHistory = true
            if (job.status === 'completed' && job.tool === 'transcribe') {
              setActiveTranscriptJobId(job.id)
            }
          }
        }
      }
      if (shouldRefreshHistory) {
        void refreshHistory()
      }
    })

    const unsubModels = window.omnishift.onModelProgress((models) => {
      setModels(models)
    })

    const unsubUpdater = window.omnishift.onUpdateState((state) => {
      setUpdateState(state)
    })

    return () => {
      unsubQueue()
      unsubModels()
      unsubUpdater()
    }
  }, [bootstrap, refreshHistory, setActiveTranscriptJobId, setJobs, setModels, setUpdateState])

  const renderPage = () => {
    switch (activeSection) {
      case 'home':
        return <HomePage />
      case 'video':
        return <VideoConverterPage />
      case 'image':
        return <ImageConverterPage />
      case 'document':
        return <DocumentConverterPage />
      case 'audio':
        return <AudioConverterPage />
      case 'extract-audio':
        return <ExtractAudioPage />
      case 'transcribe':
        return <TranscribePage />
      case 'history':
        return <HistoryPage />
      case 'settings':
        return <SettingsPage />
    }
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0B0D11] text-[#F3F5F8] overflow-hidden">
      <TitleBar />
      <div className="flex-1 min-h-0 flex">
        <Sidebar />
        <div className="flex-1 min-w-0 flex flex-col">
          <main className="flex-1 min-h-0 overflow-y-auto px-6 pt-5">{renderPage()}</main>
          <QueueDrawer />
        </div>
      </div>
    </div>
  )
}

export default App


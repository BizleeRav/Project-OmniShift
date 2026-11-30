import fs from 'fs'
import path from 'path'
import Database from 'better-sqlite3'
import type {
  AppSettings,
  HistoryRecord,
  HistoryStats,
  ToolKind,
  TranscriptionResult,
  TranscriptionSegment
} from '@shared/types'

export class OmniDatabase {
  private db: Database.Database
  private defaultOutputDir: string
  private closed = false

  constructor(dbPath: string, defaultOutputDir: string) {
    this.defaultOutputDir = defaultOutputDir
    fs.mkdirSync(path.dirname(dbPath), { recursive: true })
    this.db = new Database(dbPath)
    this.db.pragma('journal_mode = WAL')
    this.db.pragma('foreign_keys = ON')
    this.migrate()
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS history (
        id TEXT PRIMARY KEY,
        tool TEXT NOT NULL,
        input_path TEXT NOT NULL,
        input_name TEXT NOT NULL,
        input_size INTEGER NOT NULL,
        output_path TEXT NOT NULL,
        output_size INTEGER NOT NULL,
        target_format TEXT NOT NULL,
        status TEXT NOT NULL,
        error TEXT,
        duration_ms INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        transcription_id TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_history_created ON history(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_history_tool ON history(tool);

      CREATE TABLE IF NOT EXISTS transcriptions (
        id TEXT PRIMARY KEY,
        job_id TEXT NOT NULL,
        input_path TEXT NOT NULL,
        input_name TEXT NOT NULL,
        language TEXT NOT NULL,
        model_id TEXT NOT NULL,
        segments_json TEXT NOT NULL,
        full_text TEXT NOT NULL,
        exported_paths_json TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_transcriptions_job ON transcriptions(job_id);
    `)
  }

  getDefaultSettings(): AppSettings {
    return {
      language: 'en',
      outputMode: 'same-as-source',
      customOutputDir: this.defaultOutputDir,
      conflictResolution: 'rename',
      maxConcurrentJobs: 2,
      libreOfficePath: '',
      preferMsOfficeForPdf: true,
      cloudProvider: 'none',
      cloudApiKeyConfigured: false
    }
  }

  getSettings(): AppSettings {
    const defaults = this.getDefaultSettings()
    const rows = this.db.prepare('SELECT key, value FROM settings').all() as Array<{
      key: string
      value: string
    }>

    const merged: Record<string, unknown> = { ...defaults }
    let hasEncryptedKey = false
    for (const row of rows) {
      if (row.key === 'cloudApiKeyEncrypted') {
        hasEncryptedKey = row.value.length > 0
        continue
      }
      try {
        merged[row.key] = JSON.parse(row.value)
      } catch {
        merged[row.key] = row.value
      }
    }
    merged.cloudApiKeyConfigured = hasEncryptedKey
    return merged as unknown as AppSettings
  }

  updateSettings(patch: Partial<AppSettings>): AppSettings {
    const upsert = this.db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    )
    const tx = this.db.transaction((entries: Array<[string, unknown]>) => {
      for (const [key, val] of entries) {
        if (key === 'cloudApiKeyConfigured' || val === undefined) continue
        upsert.run(key, JSON.stringify(val))
      }
    })
    tx(Object.entries(patch))
    return this.getSettings()
  }

  setRawSetting(key: string, value: string): void {
    this.db
      .prepare(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      )
      .run(key, value)
  }

  getRawSetting(key: string): string | null {
    const row = this.db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
      | { value: string }
      | undefined
    return row ? row.value : null
  }

  addHistory(record: HistoryRecord): void {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO history (
          id, tool, input_path, input_name, input_size,
          output_path, output_size, target_format, status,
          error, duration_ms, created_at, transcription_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        record.id,
        record.tool,
        record.inputPath,
        record.inputName,
        record.inputSize,
        record.outputPath,
        record.outputSize,
        record.targetFormat,
        record.status,
        record.error ?? null,
        record.durationMs,
        record.createdAt,
        record.transcriptionId ?? null
      )
  }

  listHistory(options?: { limit?: number; tool?: ToolKind | 'all'; search?: string }): HistoryRecord[] {
    const limit = Math.min(Math.max(options?.limit ?? 100, 1), 500)
    const clauses: string[] = []
    const params: unknown[] = []

    if (options?.tool && options.tool !== 'all') {
      clauses.push('tool = ?')
      params.push(options.tool)
    }

    if (options?.search && options.search.trim()) {
      clauses.push('(LOWER(input_name) LIKE ? OR LOWER(target_format) LIKE ?)')
      const q = `%${options.search.trim().toLowerCase()}%`
      params.push(q, q)
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : ''
    params.push(limit)

    const rows = this.db
      .prepare(`SELECT * FROM history ${where} ORDER BY created_at DESC LIMIT ?`)
      .all(...params) as Array<Record<string, unknown>>

    return rows.map((row) => ({
      id: String(row.id),
      tool: row.tool as ToolKind,
      inputPath: String(row.input_path),
      inputName: String(row.input_name),
      inputSize: Number(row.input_size),
      outputPath: String(row.output_path),
      outputSize: Number(row.output_size),
      targetFormat: String(row.target_format),
      status: row.status as HistoryRecord['status'],
      error: row.error ? String(row.error) : undefined,
      durationMs: Number(row.duration_ms),
      createdAt: Number(row.created_at),
      transcriptionId: row.transcription_id ? String(row.transcription_id) : undefined
    }))
  }

  deleteHistory(id: string): void {
    this.db.prepare('DELETE FROM history WHERE id = ?').run(id)
  }

  clearHistory(): void {
    this.db.prepare('DELETE FROM history').run()
  }

  getHistoryStats(): HistoryStats {
    const counts = this.db
      .prepare(
        `SELECT
          SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
          SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed,
          SUM(CASE WHEN status = 'completed' AND input_size > output_size AND output_size > 0 THEN (input_size - output_size) ELSE 0 END) as saved
        FROM history`
      )
      .get() as { completed: number | null; failed: number | null; saved: number | null }

    const byToolRows = this.db
      .prepare(`SELECT tool, COUNT(*) as cnt FROM history WHERE status = 'completed' GROUP BY tool`)
      .all() as Array<{ tool: ToolKind; cnt: number }>

    const byTool: Record<ToolKind, number> = {
      video: 0,
      image: 0,
      document: 0,
      audio: 0,
      'extract-audio': 0,
      transcribe: 0
    }
    for (const r of byToolRows) {
      if (r.tool in byTool) {
        byTool[r.tool] = Number(r.cnt)
      }
    }

    const sevenDaysAgo = Date.now() - 6 * 86400000
    const dailyRows = this.db
      .prepare(
        `SELECT created_at FROM history WHERE status = 'completed' AND created_at >= ? ORDER BY created_at ASC`
      )
      .all(sevenDaysAgo) as Array<{ created_at: number }>

    const dailyMap = new Map<string, number>()
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(Date.now() - i * 86400000)
      const key = d.toISOString().slice(0, 10)
      dailyMap.set(key, 0)
    }
    for (const row of dailyRows) {
      const key = new Date(row.created_at).toISOString().slice(0, 10)
      if (dailyMap.has(key)) {
        dailyMap.set(key, (dailyMap.get(key) ?? 0) + 1)
      }
    }

    return {
      totalCompleted: Number(counts.completed ?? 0),
      totalFailed: Number(counts.failed ?? 0),
      totalBytesSaved: Number(counts.saved ?? 0),
      byTool,
      recentDaily: Array.from(dailyMap.entries()).map(([date, count]) => ({ date, count }))
    }
  }

  saveTranscription(result: TranscriptionResult): void {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO transcriptions (
          id, job_id, input_path, input_name, language, model_id,
          segments_json, full_text, exported_paths_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        result.id,
        result.jobId,
        result.inputPath,
        result.inputName,
        result.language,
        result.modelId,
        JSON.stringify(result.segments),
        result.fullText,
        JSON.stringify(result.exportedPaths),
        result.createdAt,
        result.updatedAt
      )
  }

  getTranscriptionByJob(jobId: string): TranscriptionResult | null {
    const row = this.db
      .prepare('SELECT * FROM transcriptions WHERE job_id = ? OR id = ? LIMIT 1')
      .get(jobId, jobId) as Record<string, unknown> | undefined
    if (!row) return null
    return {
      id: String(row.id),
      jobId: String(row.job_id),
      inputPath: String(row.input_path),
      inputName: String(row.input_name),
      language: String(row.language),
      modelId: String(row.model_id),
      segments: JSON.parse(String(row.segments_json)) as TranscriptionSegment[],
      fullText: String(row.full_text),
      exportedPaths: JSON.parse(String(row.exported_paths_json)) as string[],
      createdAt: Number(row.created_at),
      updatedAt: Number(row.updated_at)
    }
  }

  updateTranscriptionSegments(id: string, segments: TranscriptionSegment[]): TranscriptionResult | null {
    const existing = this.getTranscriptionByJob(id)
    if (!existing) return null
    const fullText = segments.map((s) => s.text.trim()).filter(Boolean).join('\n')
    const updatedAt = Date.now()
    this.db
      .prepare('UPDATE transcriptions SET segments_json = ?, full_text = ?, updated_at = ? WHERE id = ?')
      .run(JSON.stringify(segments), fullText, updatedAt, existing.id)
    return {
      ...existing,
      segments,
      fullText,
      updatedAt
    }
  }

  isOpen(): boolean {
    return !this.closed && this.db.open
  }

  close(): void {
    if (this.closed) return
    this.closed = true
    this.db.close()
  }
}


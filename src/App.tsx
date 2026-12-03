import { useEffect, useRef, useState, type ReactNode } from 'react'
import { advance, evidenceFor, makeRun, patchFor, readRun, saveRun, type Run } from './demo/run'
import { Breeze, Icon, WindMark } from './ui/Icons'
import './styles.css'

type Screen = 'task' | 'run' | 'review'
const tabs: { id: Screen; text: string }[] = [
  { id: 'task', text: 'Task' },
  { id: 'run', text: 'Run' },
  { id: 'review', text: 'Review' },
]
const title = 'Export confirmed attendees'
const stages = [
  { name: 'Check the baseline', description: 'Run the exporter against the original sample data.' },
  { name: 'Apply the change', description: 'Limit the CSV export to confirmed attendees.' },
  { name: 'Verify the export', description: 'Re-run the same checks against the updated sample.' },
]
const checkpointsMs = [1200, 1750, 1400]

function resumeView(run: Run | null): Screen {
  return !run ? 'task' : run.step === 3 ? 'review' : 'run'
}

function loadInitial() {
  try {
    return { run: readRun(), warning: '' }
  } catch {
    return { run: null, warning: 'This browser could not restore the last run.' }
  }
}

function ordinal(run: Run) {
  return run.id.slice(-8).toUpperCase()
}

function Button({ children, secondary, onClick }: { children: ReactNode; secondary?: boolean; onClick: () => void }) {
  return <button className={secondary ? 'cta secondary' : 'cta'} type="button" onClick={onClick}>{children}</button>
}

function PatchPreview({ patch }: { patch: string }) {
  const all = patch.trimEnd().split('\n')
  const hunk = all.findIndex((line) => line.startsWith('@@'))
  const path = all.find((line) => line.startsWith('+++ '))?.replace(/^\+\+\+ (?:b\/)?/, '')
  const lines = hunk >= 0 ? all.slice(hunk + 1) : all
  return (
    <figure className="diff" aria-label="Actual before and after code diff">
      <figcaption><Icon name="file"/> {path || 'Fixture patch'}</figcaption>
      <ol>
        {lines.map((line, i) => {
          const tone = line.startsWith('+') ? 'add' : line.startsWith('-') ? 'remove' : 'context'
          return <li key={i} data-tone={tone}>{line}</li>
        })}
      </ol>
    </figure>
  )
}

function savePatch(run: Run) {
  const url = URL.createObjectURL(new Blob([patchFor(run)], { type: 'text/plain;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'confirmed-attendees.patch'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function App() {
  const [initial] = useState(loadInitial)
  const [run, setRun] = useState<Run | null>(initial.run)
  const [screen, setScreen] = useState<Screen>(() => resumeView(initial.run))
  const [storageWarning, setStorageWarning] = useState(initial.warning)
  const [executionError, setExecutionError] = useState('')
  const [downloaded, setDownloaded] = useState(false)
  const main = useRef<HTMLElement>(null)
  const moveFocus = useRef(false)
  const runRef = useRef(run)
  const lastSaved = useRef(true)

  const evidence = run ? evidenceFor(run) : null

  function visit(next: Screen) {
    if (next === screen) return
    moveFocus.current = true
    setScreen(next)
  }

  useEffect(() => {
    if (moveFocus.current) {
      moveFocus.current = false
      window.scrollTo(0, 0)
      main.current?.focus({ preventScroll: true })
    }
  }, [screen])

  function commit(next: Run) {
    runRef.current = next
    setRun(next)
    try {
      saveRun(next)
      const saved = readRun()
      lastSaved.current = saved?.id === next.id
      if (!lastSaved.current) {
        setStorageWarning('Progress can continue now, but this browser cannot save it across a refresh.')
      }
    } catch {
      lastSaved.current = false
      setStorageWarning('Progress can continue now, but this browser cannot save it across a refresh.')
    }
  }

  useEffect(() => {
    function syncRun(event: StorageEvent) {
      if (!lastSaved.current) return
      try {
        if (event.storageArea !== window.localStorage) return
        const current = readRun()
        if (current?.id === runRef.current?.id && current?.step === runRef.current?.step && current?.paused === runRef.current?.paused) return
        // Observe the saved checkpoint rather than resurrecting a stale run from this tab.
        runRef.current = current
        setRun(current)
      } catch {
        // Keep this tab usable if storage is unavailable.
      }
    }
    window.addEventListener('storage', syncRun)
    return () => window.removeEventListener('storage', syncRun)
  }, [])

  useEffect(() => {
    if (!run || run.paused || run.step === 3 || executionError) return
    const timer = window.setTimeout(() => {
      const current = runRef.current
      if (!current || current.id !== run.id || current.step !== run.step || current.paused) return
      try {
        // The checkpoint determines what work comes next after any refresh.
        // No project mutation or publish action runs in the background.
        commit(advance(current))
      } catch {
        setExecutionError('The sample run stopped. Your last completed step is still available.')
      }
    }, checkpointsMs[run.step])
    return () => window.clearTimeout(timer)
  }, [run, executionError])

  function start() {
    if (runRef.current) {
      visit(runRef.current.step === 3 ? 'review' : 'run')
      return
    }
    try {
      const previous = readRun()
      if (previous) {
        runRef.current = previous
        setRun(previous)
        visit(resumeView(previous))
        return
      }
    } catch {
      // Storage-disabled mode is intentionally supported.
    }
    setDownloaded(false)
    setExecutionError('')
    commit(makeRun())
    visit('run')
  }

  function startOver() {
    const current = runRef.current
    if (!current || current.step !== 3) return
    setDownloaded(false)
    setExecutionError('')
    commit(makeRun())
    visit('run')
  }

  function togglePause() {
    const current = runRef.current
    if (!current || current.step === 3) return
    commit({ ...current, paused: !current.paused })
  }

  return (
    <div className="app-shell">
      <a className="skip" href="#workspace">Skip to workspace</a>
      <header className="masthead">
        <div className="wordmark"><WindMark/><span>VayuAlert</span></div>
      </header>

      <main className="workspace" id="workspace" tabIndex={-1} ref={main} aria-labelledby="screen-title">
        {screen === 'task' && (
          <>
            <h1 className="screen-title" id="screen-title">Set a task in motion.</h1>
            <p className="lead">Take a small change from a failing test to a patch you can review. Try it on a sample project.</p>
            <Breeze/>
            <section className="brief" aria-label="Guided task">
              <Icon name="file"/>
              <div>
                <h2>{title}</h2>
                <p>College event list · CSV export</p>
              </div>
            </section>
            <div className="actions">
              <Button onClick={start}>
                {run ? run.step === 3 ? 'View the review' : 'Open current run' : 'Run guided demo'}
                <Icon name="arrow"/>
              </Button>
              <p className="footnote">No AI keys needed</p>
            </div>
          </>
        )}

        {screen === 'run' && (
          <>
            <h1 className="screen-title is-run" id="screen-title">Follow the run.</h1>
            <p className="lead">{run ? 'See what VayuAlert checks, changes, and verifies.' : 'Start the guided demo to see its steps here.'}</p>
            {run ? (
              <>
                <ol className="timeline" aria-label="Run stages">
                  {stages.map((stage, i) => {
                    const status = run.step > i ? 'done' : run.step === i ? 'current' : 'queued'
                    const fullLabel = status === 'done' ? 'Complete' : status === 'queued' ? 'Waiting' : executionError ? 'Stopped' : run.paused ? 'Paused' : 'In progress'
                    const report = i === 0 ? evidence?.before : i === 2 ? evidence?.after : null
                    const detail = status === 'done' && report
                      ? i === 0
                        ? `${report.total - report.passed} of ${report.total} checks failed on the original sample.`
                        : `${report.passed} of ${report.total} checks passed on the updated sample.`
                      : status === 'done' && i === 1
                        ? 'Updated the sample to export confirmed attendees only.'
                        : stage.description
                    return (
                      <li key={stage.name} data-state={status} aria-current={status === 'current' ? 'step' : undefined}>
                        <span className="timeline-node" aria-hidden="true">
                          {status === 'done' ? <Icon name="check"/> : status === 'current' ? <span className="inner-node"/> : <span className="tiny-node"/>}
                        </span>
                        <div className="timeline-content">
                          <h2>{stage.name}<span className="sr-only">: {fullLabel}</span></h2>
                          <p>{detail}</p>
                        </div>
                      </li>
                    )
                  })}
                </ol>
                <div className="run-metadata">
                  <p role="status"><Icon name="clock"/> {executionError ? 'Run stopped' : run.paused ? 'Paused at a checkpoint' : run.step === 3 ? 'Verification complete' : `Stage ${run.step + 1} of 3`}</p>
                  <p>Run <span className="run-id" aria-label={`Run ID ${run.id}`}>{ordinal(run)}</span></p>
                </div>
                <div className="actions">
                  {executionError
                    ? <Button secondary onClick={() => { setExecutionError(''); if (run.paused) togglePause() }}><Icon name="play"/> Retry step</Button>
                    : run.step === 3
                      ? <Button onClick={() => visit('review')}>Review the change <Icon name="arrow"/></Button>
                      : <Button secondary onClick={togglePause}><Icon name={run.paused ? 'play' : 'pause'}/> {run.paused ? 'Resume run' : 'Pause run'}</Button>}
                </div>
              </>
            ) : <div className="actions"><Button onClick={start}>Run guided demo <Icon name="arrow"/></Button></div>}
          </>
        )}

        {screen === 'review' && (
          <>
            <h1 className="screen-title" id="screen-title">Review the change.</h1>
            {run?.step === 3 && evidence?.after ? (
              <>
                <p className="badge">{evidence.after.passed} / {evidence.after.total} tests passed</p>
                <p className="lead">The export now includes only confirmed attendees.</p>
                <PatchPreview patch={patchFor(run)}/>
                <details className="evidence">
                  <summary>View test results</summary>
                  <ul>{evidence.after.checks.map((check) => (
                    <li key={check.name}>
                      <Icon name={check.passed ? 'check' : 'alert'}/>
                      <span><strong>{check.name}</strong><small>{check.passed ? 'Passed' : 'Failed'} · {check.detail}</small></span>
                    </li>
                  ))}</ul>
                </details>
                <div className="actions">
                  <Button onClick={() => { savePatch(run); setDownloaded(true) }}><Icon name="download"/> Download patch</Button>
                  {downloaded && <p className="footnote" role="status">Patch download prepared.</p>}
                  <button className="text-button" type="button" onClick={startOver}><Icon name="reset"/> Run again</button>
                </div>
              </>
            ) : (
              <>
                <p className="lead">The patch and test results will appear after the demo finishes.</p>
                <div className="actions">
                  <Button onClick={run ? () => visit('run') : start}>{run ? 'Back to run' : 'Run guided demo'} <Icon name="arrow"/></Button>
                </div>
              </>
            )}
          </>
        )}

        {executionError && <p className="subscription is-error" role="alert">{executionError}</p>}
        {storageWarning && <p className="subscription" role="status">{storageWarning}</p>}
      </main>

      <nav className="nav" aria-label="Workspace">
        {tabs.map((tab) => (
          <button key={tab.id} type="button" onClick={() => visit(tab.id)} aria-current={screen === tab.id ? 'step' : undefined}>{tab.text}</button>
        ))}
      </nav>
    </div>
  )
}

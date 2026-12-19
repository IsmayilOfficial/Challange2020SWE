import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  C_PHASE_LINES,
  JS_PHASE_LINES,
  ORIGINAL_MAIN_C,
  PACKER_JS_SOURCE,
} from './codeComparison';
import {
  DEFAULT_SMART_CONFIG,
  GridCell,
  PackMode,
  SmartPackConfig,
  runWordPacker,
} from './packer';
import { DEFAULT_FILE_TXT, SAMPLE_PRESETS } from './presets';

function makeEmptyRowCells(width: number): GridCell[] {
  return Array.from({ length: width }, () => ({
    char: '·',
    kind: 'pad' as const,
  }));
}

export function App() {
  const [inputText, setInputText] = useState<string>(DEFAULT_FILE_TXT);
  const [mode, setMode] = useState<PackMode>('strict');
  const [smartConfig, setSmartConfig] = useState<SmartPackConfig>(DEFAULT_SMART_CONFIG);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('original');
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'final' | 'step'>('final');
  const [diffFilter, setDiffFilter] = useState<'all' | 'diff'>('all');
  const [sourceOpen, setSourceOpen] = useState<boolean>(false);
  const [copiedPane, setCopiedPane] = useState<'c' | 'js' | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const strictResult = useMemo(() => runWordPacker(inputText, 'strict'), [inputText]);
  const smartResult = useMemo(
    () => runWordPacker(inputText, 'smart', smartConfig),
    [inputText, smartConfig]
  );
  const result = mode === 'strict' ? strictResult : smartResult;

  const totalSteps = result.steps.length;
  const safeStepIndex = totalSteps > 0 ? Math.min(stepIndex, totalSteps - 1) : 0;
  const activeStep = totalSteps > 0 ? result.steps[safeStepIndex] : null;

  // Reset playback to final step whenever input, mode, or Smart Pack config changes
  useEffect(() => {
    setIsPlaying(false);
    setStepIndex(Math.max(0, result.steps.length - 1));
    setViewMode('final');
  }, [inputText, mode, smartConfig, result.steps.length]);

  useEffect(() => {
    if (!isPlaying || totalSteps === 0) return;
    const timer = window.setInterval(() => {
      setStepIndex((prev) => {
        if (prev >= totalSteps - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 650);
    return () => window.clearInterval(timer);
  }, [isPlaying, totalSteps]);

  const handleStepSelect = useCallback(
    (nextIdx: number) => {
      if (totalSteps === 0) return;
      setIsPlaying(false);
      setViewMode('step');
      setStepIndex(Math.max(0, Math.min(nextIdx, totalSteps - 1)));
    },
    [totalSteps]
  );

  const handleTogglePlay = useCallback(() => {
    if (totalSteps === 0) return;
    setViewMode('step');
    if (safeStepIndex >= totalSteps - 1) {
      setStepIndex(0);
      setIsPlaying(true);
    } else {
      setIsPlaying((p) => !p);
    }
  }, [totalSteps, safeStepIndex]);

  // Global keyboard shortcuts for Step Debugger navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT' || target.isContentEditable) {
          return;
        }
      }

      if (totalSteps === 0) return;

      if (e.key === 'ArrowLeft' || e.key === 'j') {
        e.preventDefault();
        handleStepSelect(safeStepIndex - 1);
      } else if (e.key === 'ArrowRight' || e.key === 'k') {
        e.preventDefault();
        handleStepSelect(safeStepIndex + 1);
      } else if (e.key === ' ') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'Home') {
        e.preventDefault();
        handleStepSelect(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        handleStepSelect(totalSteps - 1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [totalSteps, safeStepIndex, handleStepSelect, handleTogglePlay]);

  const handlePresetChange = (presetId: string) => {
    setSelectedPresetId(presetId);
    const preset = SAMPLE_PRESETS.find((p) => p.id === presetId);
    if (preset) {
      setInputText(preset.content);
    }
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setSelectedPresetId('custom');
    setInputText(text);
    e.target.value = '';
  };

  const handleDownloadInput = () => {
    const blob = new Blob([inputText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'file.txt';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyStdout = async () => {
    try {
      await navigator.clipboard.writeText(result.stdout);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const handleCopySource = async (pane: 'c' | 'js', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPane(pane);
      window.setTimeout(() => setCopiedPane(null), 1600);
    } catch {
      setCopiedPane(null);
    }
  };

  const cLines = useMemo(() => ORIGINAL_MAIN_C.split('\n'), []);
  const jsLines = useMemo(() => PACKER_JS_SOURCE.split('\n'), []);
  const activeCPhase =
    viewMode === 'step' && activeStep && mode === 'strict'
      ? C_PHASE_LINES[activeStep.phase]
      : null;
  const activeJsPhase =
    viewMode === 'step' && activeStep && mode === 'strict'
      ? JS_PHASE_LINES[activeStep.phase]
      : null;

  // Displayed grid rows for active mode (sec[maxRows - 1] down to sec[0])
  const emptyRowCells = useMemo(() => makeEmptyRowCells(result.width), [result.width]);
  const displayedGridRows = useMemo(() => {
    if (viewMode === 'step' && activeStep) {
      return Array.from({ length: result.maxRows }, (_, idx) => {
        const secIdx = result.maxRows - 1 - idx;
        const cells = activeStep.secCells[secIdx];
        const isPopulated = cells && cells.length === result.width;
        return {
          secIdx,
          cells: isPopulated ? cells : emptyRowCells,
          isPopulated,
          isHighlighted: activeStep.highlightSec.includes(secIdx),
        };
      });
    }
    return result.rowCells.map((cells, idx) => ({
      secIdx: result.maxRows - 1 - idx,
      cells,
      isPopulated: true,
      isHighlighted: false,
    }));
  }, [viewMode, activeStep, result.rowCells, result.maxRows, result.width, emptyRowCells]);

  // Live Strict C vs Smart Pack comparison rows (aligned by sec[i] from highest index to 0)
  const diffRows = useMemo(() => {
    const maxSecCount = Math.max(strictResult.maxRows, smartResult.maxRows);
    const items: {
      secIdx: number;
      strictStr: string | null;
      smartStr: string | null;
      isDifferent: boolean;
    }[] = [];

    for (let secIdx = maxSecCount - 1; secIdx >= 0; secIdx--) {
      const strictPos = strictResult.maxRows - 1 - secIdx;
      const smartPos = smartResult.maxRows - 1 - secIdx;
      const strictStr =
        secIdx < strictResult.maxRows ? strictResult.rows[strictPos] ?? null : null;
      const smartStr =
        secIdx < smartResult.maxRows ? smartResult.rows[smartPos] ?? null : null;
      items.push({
        secIdx,
        strictStr,
        smartStr,
        isDifferent: strictStr !== smartStr,
      });
    }
    return items;
  }, [strictResult, smartResult]);

  const diffCount = diffRows.filter((r) => r.isDifferent).length;
  const visibleDiffRows =
    diffFilter === 'diff' ? diffRows.filter((r) => r.isDifferent) : diffRows;

  const rawLineCount = inputText.split(/\r?\n/).length;
  const maxInputsCap = mode === 'strict' ? 10 : smartResult.maxRows * 2;

  return (
    <div className="workbench">
      <header className="topbar">
        <div className="brand">Challange2020SWE</div>
        <div className="topbar-actions">
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,text/plain"
            className="sr-only"
            onChange={handleFileChange}
            aria-label="Upload file.txt"
          />
          <button type="button" className="btn" onClick={handleUploadClick}>
            Upload file.txt
          </button>
          <button type="button" className="btn btn-primary" onClick={handleDownloadInput}>
            Download file.txt
          </button>
        </div>
      </header>

      <div className="toolbar">
        <div className="toolbar-group">
          <div className="segmented" role="group" aria-label="Packing algorithm mode">
            <button
              type="button"
              className={`segmented-btn ${mode === 'strict' ? 'active' : ''}`}
              onClick={() => setMode('strict')}
            >
              Strict C Mode
            </button>
            <button
              type="button"
              className={`segmented-btn ${mode === 'smart' ? 'active' : ''}`}
              onClick={() => setMode('smart')}
            >
              Smart Pack Mode
            </button>
          </div>

          <div className="select-wrap">
            <label htmlFor="preset-select" className="field-label">
              Sample Preset
            </label>
            <select
              id="preset-select"
              className="select"
              value={selectedPresetId}
              onChange={(e) => handlePresetChange(e.target.value)}
            >
              {SAMPLE_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
              {selectedPresetId === 'custom' && <option value="custom">Custom Input</option>}
            </select>
          </div>

          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              handlePresetChange('original');
              setSmartConfig(DEFAULT_SMART_CONFIG);
            }}
          >
            Reset
          </button>

          <div className="smart-config" aria-label="Smart Pack dimensions and padding">
            <span className="field-label">Smart Pack:</span>
            <label className="config-field">
              <span className="field-label">Width</span>
              <input
                type="number"
                className="num-input"
                min={6}
                max={20}
                value={smartConfig.width}
                onChange={(e) =>
                  setSmartConfig((prev) => ({
                    ...prev,
                    width: Math.max(6, Math.min(20, Number(e.target.value) || 10)),
                  }))
                }
                aria-label="Smart Pack row width"
              />
            </label>
            <label className="config-field">
              <span className="field-label">Rows</span>
              <input
                type="number"
                className="num-input"
                min={4}
                max={16}
                value={smartConfig.maxRows}
                onChange={(e) =>
                  setSmartConfig((prev) => ({
                    ...prev,
                    maxRows: Math.max(4, Math.min(16, Number(e.target.value) || 10)),
                  }))
                }
                aria-label="Smart Pack max rows"
              />
            </label>
            <label className="config-field">
              <span className="field-label">Pad</span>
              <input
                type="text"
                className="char-input"
                maxLength={1}
                value={smartConfig.padChar}
                onChange={(e) =>
                  setSmartConfig((prev) => ({
                    ...prev,
                    padChar: e.target.value === '' ? '+' : e.target.value[0],
                  }))
                }
                aria-label="Smart Pack padding character"
              />
            </label>
          </div>
        </div>

        <div className="mode-note">
          {mode === 'strict'
            ? 'Strict C fixed at 10×10, pad "+"'
            : `Smart Pack active at ${smartResult.maxRows}×${smartResult.width}, pad "${smartResult.padChar}"`}
        </div>
      </div>

      <div className="main-split">
        {/* Left: Input Editor */}
        <section className="panel" aria-label="Input file editor">
          <div className="panel-head">
            <h2 className="panel-title">Input Buffer (file.txt)</h2>
            <span className="meta-line">
              {result.wordsRead.length}/{maxInputsCap} loaded · {rawLineCount} lines
            </span>
          </div>

          <div className="editor-frame">
            <div className="line-rail" aria-hidden="true">
              {result.lineValidations.map((line) => (
                <div
                  key={line.lineNumber}
                  className={`line-rail-row ${
                    line.status === 'too-long'
                      ? 'too-long'
                      : line.status === 'over-limit'
                        ? 'over-limit'
                        : ''
                  }`}
                >
                  <span>{String(line.lineNumber).padStart(2, '0')}</span>
                  <span>
                    {line.length}/{result.width}
                  </span>
                </div>
              ))}
            </div>
            <textarea
              className="editor-textarea"
              aria-label="file.txt contents"
              value={inputText}
              onChange={(e) => {
                setSelectedPresetId('custom');
                setInputText(e.target.value);
              }}
              spellCheck={false}
              placeholder={`Enter one word per line (max ${result.width} chars)...`}
            />
          </div>

          {result.warnings.length > 0 ? (
            <div className="warning-box" role="status">
              {result.warnings.map((w, idx) => (
                <div key={idx}>Warning: {w}</div>
              ))}
            </div>
          ) : (
            <div className="meta-line">
              Words up to {result.width} characters pass validation.{' '}
              {mode === 'strict'
                ? 'Blank lines count as empty slots in Strict C mode.'
                : 'Blank lines are skipped in Smart Pack mode.'}
            </div>
          )}
        </section>

        {/* Right: Visual Grid & Stdout */}
        <section className="panel" aria-label="Packed character grid output">
          <div className="panel-head">
            <h2 className="panel-title">
              {result.maxRows}&times;{result.width} Grid View (
              {viewMode === 'step' && activeStep ? `Step ${activeStep.index + 1}` : 'Final Output'})
            </h2>
            <div className="toolbar-group">
              <div className="segmented" role="group" aria-label="Grid display state">
                <button
                  type="button"
                  className={`segmented-btn ${viewMode === 'final' ? 'active' : ''}`}
                  onClick={() => {
                    setIsPlaying(false);
                    setViewMode('final');
                  }}
                >
                  Final
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${viewMode === 'step' ? 'active' : ''}`}
                  onClick={() => setViewMode('step')}
                >
                  Step Live
                </button>
              </div>
              <button type="button" className="btn btn-sm" onClick={handleCopyStdout}>
                {copied ? 'Copied' : 'Copy stdout'}
              </button>
            </div>
          </div>

          <div
            className="grid-board"
            role="grid"
            aria-label={`${result.maxRows} by ${result.width} packed character grid`}
          >
            {displayedGridRows.map((row) => (
              <div key={row.secIdx} className="grid-row" role="row">
                <span className={`grid-row-label ${row.isHighlighted ? 'active-row' : ''}`}>
                  sec[{row.secIdx}]
                </span>
                <div className={`grid-cells cols-${result.width}`}>
                  {row.cells.map((cell, colIdx) => (
                    <div
                      key={colIdx}
                      role="gridcell"
                      title={cell.wordLabel ? `From "${cell.wordLabel}"` : undefined}
                      className={`cell ${row.isPopulated ? cell.kind : 'empty'}`}
                    >
                      {cell.char}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="legend">
            <span className="legend-item">
              <span className="swatch exact" /> Exact {result.width}-char word
            </span>
            <span className="legend-item">
              <span className="swatch wordA" /> Word 1
            </span>
            <span className="legend-item">
              <span className="swatch wordB" /> Word 2
            </span>
            <span className="legend-item">
              <span className="swatch pad" /> Padding ({result.padChar})
            </span>
          </div>

          <pre className="stdout-block" aria-label="Console stdout output">
            {result.stdout}
          </pre>
        </section>
      </div>

      {/* Live Strict C vs Smart Pack Side-by-Side Diff */}
      <section className="diff-section" aria-label="Strict C versus Smart Pack live diff">
        <div className="diff-head">
          <div className="diff-summary">
            <h2 className="panel-title">Live Diff: Strict C vs Smart Pack</h2>
            <span className="meta-line">
              {diffCount} {diffCount === 1 ? 'row differs' : 'rows differ'} · Strict C kept{' '}
              {strictResult.packedWordsCount} words · Smart Pack kept {smartResult.packedWordsCount}{' '}
              words
            </span>
          </div>

          <div className="segmented" role="group" aria-label="Diff row filter">
            <button
              type="button"
              className={`segmented-btn ${diffFilter === 'all' ? 'active' : ''}`}
              onClick={() => setDiffFilter('all')}
            >
              All Rows
            </button>
            <button
              type="button"
              className={`segmented-btn ${diffFilter === 'diff' ? 'active' : ''}`}
              onClick={() => setDiffFilter('diff')}
            >
              Differences Only ({diffCount})
            </button>
          </div>
        </div>

        <div className="diff-table-wrap">
          <table className="diff-table">
            <thead>
              <tr>
                <th>Row</th>
                <th>Strict C (10×10, pad +)</th>
                <th>Status</th>
                <th>
                  Smart Pack ({smartResult.maxRows}×{smartResult.width}, pad {smartResult.padChar})
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleDiffRows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="diff-empty-cell">
                    Outputs are identical across all rows.
                  </td>
                </tr>
              ) : (
                visibleDiffRows.map((row) => {
                  const maxLen = Math.max(
                    row.strictStr?.length ?? 0,
                    row.smartStr?.length ?? 0
                  );
                  return (
                    <tr key={row.secIdx} className={row.isDifferent ? 'row-diff' : ''}>
                      <td className="diff-idx">sec[{row.secIdx}]</td>
                      <td>
                        {row.strictStr === null ? (
                          <span className="diff-empty-cell">—</span>
                        ) : (
                          Array.from({ length: row.strictStr.length }, (_, idx) => {
                            const ch = row.strictStr![idx];
                            const otherCh = row.smartStr?.[idx];
                            const charDiffers = row.isDifferent && ch !== otherCh;
                            return (
                              <span
                                key={idx}
                                className={`diff-char ${charDiffers ? 'strict-diff' : ''}`}
                              >
                                {ch}
                              </span>
                            );
                          })
                        )}
                      </td>
                      <td className={`diff-status ${row.isDifferent ? 'changed' : 'match'}`}>
                        {row.isDifferent ? 'DIFF' : 'MATCH'}
                      </td>
                      <td>
                        {row.smartStr === null ? (
                          <span className="diff-empty-cell">—</span>
                        ) : (
                          Array.from({ length: maxLen }, (_, idx) => {
                            const ch = row.smartStr![idx];
                            if (ch === undefined) return null;
                            const otherCh = row.strictStr?.[idx];
                            const charDiffers = row.isDifferent && ch !== otherCh;
                            return (
                              <span
                                key={idx}
                                className={`diff-char ${charDiffers ? 'smart-diff' : ''}`}
                              >
                                {ch}
                              </span>
                            );
                          })
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Visual Step Trace & Memory Inspector */}
      <section className="trace-section" aria-label="Execution step trace">
        <div className="trace-controls">
          <div className="panel-head">
            <h2 className="panel-title">Execution Step Trace</h2>
            <span className="meta-line">
              Step {totalSteps > 0 ? safeStepIndex + 1 : 0} of {totalSteps}
            </span>
          </div>

          <div className="trace-buttons">
            <button
              type="button"
              className="btn btn-sm"
              disabled={safeStepIndex <= 0}
              onClick={() => handleStepSelect(0)}
            >
              First
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={safeStepIndex <= 0}
              onClick={() => handleStepSelect(safeStepIndex - 1)}
            >
              Prev
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              disabled={totalSteps === 0}
              onClick={handleTogglePlay}
            >
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={safeStepIndex >= totalSteps - 1}
              onClick={() => handleStepSelect(safeStepIndex + 1)}
            >
              Next
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={safeStepIndex >= totalSteps - 1}
              onClick={() => handleStepSelect(totalSteps - 1)}
            >
              Last
            </button>
          </div>

          <div className="trace-scrubber">
            <label htmlFor="step-range" className="field-label">
              Scrub
            </label>
            <input
              id="step-range"
              type="range"
              min={0}
              max={Math.max(0, totalSteps - 1)}
              value={safeStepIndex}
              onChange={(e) => handleStepSelect(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="shortcut-hint">
          Shortcuts: Left/Right (or J/K) step · Space play/pause · Home/End jump
        </div>

        {activeStep ? (
          <>
            <div className="step-banner">
              <span className="step-title">
                {activeStep.index + 1}. {activeStep.title}
              </span>
              <span className="step-detail">{activeStep.detail}</span>
            </div>

            <div className="trace-body">
              <div className="mem-table-wrap">
                <div className="mem-table-head">
                  arr[0..{activeStep.arr.length - 1}] Input Buffer
                </div>
                <table className="mem-table">
                  <tbody>
                    {activeStep.arr.map((val, idx) => (
                      <tr
                        key={idx}
                        className={activeStep.highlightArr.includes(idx) ? 'highlighted' : ''}
                      >
                        <td className="mem-idx">arr[{idx}]</td>
                        <td className="mem-val">{val === '' ? '""' : `"${val}"`}</td>
                        <td className="mem-len">{val.length}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mem-table-wrap">
                <div className="mem-table-head">
                  sec[0..{activeStep.sec.length - 1}] Output Buffer
                </div>
                <table className="mem-table">
                  <tbody>
                    {activeStep.sec.map((val, idx) => (
                      <tr
                        key={idx}
                        className={activeStep.highlightSec.includes(idx) ? 'highlighted' : ''}
                      >
                        <td className="mem-idx">sec[{idx}]</td>
                        <td className="mem-val">{val === '' ? '""' : `"${val}"`}</td>
                        <td className="mem-len">{val.length}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="step-list" role="listbox" aria-label="Execution steps">
                {result.steps.map((step) => (
                  <button
                    key={step.index}
                    type="button"
                    role="option"
                    aria-selected={step.index === safeStepIndex}
                    className={`step-list-item ${step.index === safeStepIndex ? 'current' : ''}`}
                    onClick={() => handleStepSelect(step.index)}
                  >
                    <span className="step-num">{String(step.index + 1).padStart(2, '0')}</span>
                    <span className="step-phase">{step.phase}</span>
                    <span className="step-name">{step.title}</span>
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : (
          <div className="meta-line">Add words to the input buffer to inspect execution steps.</div>
        )}
      </section>

      {/* Collapsible Side-by-Side Source Comparison */}
      <section className="source-section" aria-label="C and JavaScript source comparison">
        <div className="source-header">
          <div className="source-title-wrap">
            <h2 className="panel-title">Source Comparison (main.c vs JavaScript Engine)</h2>
            <span className="meta-line">
              {viewMode === 'step' && activeStep && mode === 'strict'
                ? `Highlighting active phase: ${activeStep.phase}`
                : 'Side-by-side Strict C reference and JavaScript equivalent'}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            aria-expanded={sourceOpen}
            onClick={() => setSourceOpen((prev) => !prev)}
          >
            {sourceOpen ? 'Hide Source' : 'Show Source'}
          </button>
        </div>

        {sourceOpen && (
          <div className="code-compare-grid">
            <div className="code-pane">
              <div className="code-pane-head">
                <span>main.c (Original C)</span>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => handleCopySource('c', ORIGINAL_MAIN_C)}
                >
                  {copiedPane === 'c' ? 'Copied' : 'Copy C'}
                </button>
              </div>
              <div className="code-scroll" role="region" aria-label="Original main.c source">
                {cLines.map((line, idx) => {
                  const ln = idx + 1;
                  const isHighlighted =
                    activeCPhase !== null && ln >= activeCPhase.start && ln <= activeCPhase.end;
                  return (
                    <div
                      key={ln}
                      className={`code-line ${isHighlighted ? 'active-phase' : ''}`}
                    >
                      <span className="code-ln">{ln}</span>
                      <span className="code-text">{line || ' '}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="code-pane">
              <div className="code-pane-head">
                <span>packer.js (JavaScript Engine)</span>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => handleCopySource('js', PACKER_JS_SOURCE)}
                >
                  {copiedPane === 'js' ? 'Copied' : 'Copy JS'}
                </button>
              </div>
              <div className="code-scroll" role="region" aria-label="JavaScript packer source">
                {jsLines.map((line, idx) => {
                  const ln = idx + 1;
                  const isHighlighted =
                    activeJsPhase !== null && ln >= activeJsPhase.start && ln <= activeJsPhase.end;
                  return (
                    <div
                      key={ln}
                      className={`code-line ${isHighlighted ? 'active-phase' : ''}`}
                    >
                      <span className="code-ln">{ln}</span>
                      <span className="code-text">{line || ' '}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export default App;

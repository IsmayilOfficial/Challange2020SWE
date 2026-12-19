import { useMemo, useState } from 'react';
import { DEFAULT_FILE_TXT, runWordPacker } from './packer';

export function App() {
  const [inputText, setInputText] = useState<string>(DEFAULT_FILE_TXT);

  const result = useMemo(() => runWordPacker(inputText), [inputText]);

  return (
    <main className="app">
      <header className="header">
        <h1>Challange2020SWE</h1>
        <p>
          Reads up to 10 words (max 10 chars each) from <code>file.txt</code> and packs them into a 10&times;10 character grid.
        </p>
      </header>

      <div className="grid">
        <section className="panel">
          <div className="panel-header">
            <span className="panel-title">file.txt (Input)</span>
            <button
              type="button"
              className="btn"
              onClick={() => setInputText(DEFAULT_FILE_TXT)}
            >
              Reset to default
            </button>
          </div>
          <textarea
            aria-label="file.txt input"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            spellCheck={false}
          />
          <div className="hint">
            Words read: {result.wordsRead.length} / 10
          </div>
          {result.warnings.map((w, i) => (
            <div key={i} className="warning">
              {w}
            </div>
          ))}
        </section>

        <section className="panel">
          <div className="panel-header">
            <span className="panel-title">stdout (10&times;10 Output)</span>
          </div>
          <pre className="console-output" aria-label="Program output">
            {result.stdout}
          </pre>
          <div className="hint">
            Matches <code>Challange.exe</code> output in reverse row order (<code>sec[9]</code> to <code>sec[0]</code>).
          </div>
        </section>
      </div>
    </main>
  );
}

export default App;

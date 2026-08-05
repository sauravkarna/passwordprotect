import { useState } from 'react'
import { generatePassword } from '../crypto/vaultCrypto'

type PasswordGeneratorProps = {
  onGenerate: (password: string) => void
}

export function PasswordGenerator({ onGenerate }: PasswordGeneratorProps) {
  const [length, setLength] = useState(20)
  const [uppercase, setUppercase] = useState(true)
  const [lowercase, setLowercase] = useState(true)
  const [numbers, setNumbers] = useState(true)
  const [symbols, setSymbols] = useState(true)
  const [error, setError] = useState<string | null>(null)

  function handleGenerate() {
    try {
      const password = generatePassword({
        length,
        uppercase,
        lowercase,
        numbers,
        symbols,
      })
      setError(null)
      onGenerate(password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate password.')
    }
  }

  return (
    <div className="generator">
      <div className="generator-row">
        <label className="field inline">
          <span>Length: {length}</span>
          <input
            type="range"
            min={8}
            max={64}
            value={length}
            onChange={(e) => setLength(Number(e.target.value))}
          />
        </label>
        <button type="button" className="btn secondary" onClick={handleGenerate}>
          Generate
        </button>
      </div>

      <div className="checkbox-row">
        <label>
          <input
            type="checkbox"
            checked={uppercase}
            onChange={(e) => setUppercase(e.target.checked)}
          />
          A–Z
        </label>
        <label>
          <input
            type="checkbox"
            checked={lowercase}
            onChange={(e) => setLowercase(e.target.checked)}
          />
          a–z
        </label>
        <label>
          <input
            type="checkbox"
            checked={numbers}
            onChange={(e) => setNumbers(e.target.checked)}
          />
          0–9
        </label>
        <label>
          <input
            type="checkbox"
            checked={symbols}
            onChange={(e) => setSymbols(e.target.checked)}
          />
          Symbols
        </label>
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'

function mod(value, length) {
  return ((value % length) + length) % length
}

export default function WheelSelect({
  label,
  value,
  options,
  onChange,
  className = '',
  loop = false,
  allowTyping = true,
}) {
  const rootRef = useRef(null)
  const wheelRef = useRef(null)
  const inputRef = useRef(null)
  const spinTimerRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [typing, setTyping] = useState(false)
  const [typedValue, setTypedValue] = useState('')
  const [spin, setSpin] = useState('')

  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  )
  const selectedOption = options[selectedIndex]

  useEffect(() => {
    if (open && !typing) wheelRef.current?.focus()
  }, [open, typing])

  useEffect(() => {
    if (typing) inputRef.current?.select()
  }, [typing])

  useEffect(() => () => clearTimeout(spinTimerRef.current), [])

  useEffect(() => {
    if (!open) return undefined

    const previousBodyOverflow = document.body.style.overflow
    const previousRootOverflow = document.documentElement.style.overflow
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'

    const stopPageWheel = (event) => {
      event.preventDefault()
    }

    const root = rootRef.current
    root?.addEventListener('wheel', stopPageWheel, { passive: false })

    return () => {
      document.body.style.overflow = previousBodyOverflow
      document.documentElement.style.overflow = previousRootOverflow
      root?.removeEventListener('wheel', stopPageWheel)
    }
  }, [open])

  const animateSpin = (direction) => {
    clearTimeout(spinTimerRef.current)
    setSpin(direction)
    spinTimerRef.current = setTimeout(() => setSpin(''), 180)
  }

  const setByIndex = (index) => {
    const direction = index > selectedIndex ? 'down' : 'up'

    if (loop) {
      onChange(options[mod(index, options.length)].value)
      animateSpin(direction)
      return
    }

    const nextIndex = Math.min(Math.max(index, 0), options.length - 1)
    if (nextIndex === selectedIndex) return
    onChange(options[nextIndex].value)
    animateSpin(direction)
  }

  const move = (step) => setByIndex(selectedIndex + step)

  const startTyping = () => {
    if (!allowTyping) return
    setTypedValue(selectedOption.label)
    setTyping(true)
  }

  const commitTypedValue = () => {
    const clean = typedValue.trim().toLowerCase()
    const numeric = Number(clean)
    const match = options.find(
      (option) =>
        option.label.toLowerCase() === clean ||
        String(option.value).toLowerCase() === clean ||
        (!Number.isNaN(numeric) && option.value === numeric),
    )

    if (match) {
      onChange(match.value)
      animateSpin(options.indexOf(match) > selectedIndex ? 'down' : 'up')
    }
    setTyping(false)
  }

  const visibleItems = [-2, -1, 0, 1, 2].map((offset) => {
    const index = selectedIndex + offset
    if (!loop && (index < 0 || index >= options.length)) {
      return { key: `empty-${offset}`, offset, option: null }
    }
    return {
      key: `${label}-${offset}-${options[mod(index, options.length)].value}`,
      offset,
      option: options[mod(index, options.length)],
    }
  })

  return (
    <div
      className={`wheel-field ${open ? 'open' : ''} ${className}`}
      ref={rootRef}
      onBlur={(event) => {
        if (!rootRef.current?.contains(event.relatedTarget)) {
          setOpen(false)
          setTyping(false)
        }
      }}
    >
      <span className="wheel-label">{label}</span>
      <button
        type="button"
        className="wheel-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((next) => !next)}
        onWheel={(event) => {
          event.preventDefault()
          event.stopPropagation()
          move(event.deltaY > 0 ? 1 : -1)
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            move(1)
          }
          if (event.key === 'ArrowUp') {
            event.preventDefault()
            move(-1)
          }
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            setOpen((next) => !next)
          }
        }}
      >
        {selectedOption.label}
      </button>
      {open && (
        <div
          className={`wheel-popover ${spin ? `spin-${spin}` : ''}`}
          onMouseDown={(event) => {
            if (event.target.tagName !== 'INPUT') event.preventDefault()
          }}
          onWheel={(event) => {
            event.preventDefault()
            event.stopPropagation()
          }}
        >
          <div
            className="wheel-select"
            role="listbox"
            tabIndex={0}
            ref={wheelRef}
            aria-label={label}
            aria-activedescendant={`${label}-${value}`}
            onWheel={(event) => {
              event.preventDefault()
              event.stopPropagation()
              move(event.deltaY > 0 ? 1 : -1)
            }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                move(1)
              }
              if (event.key === 'ArrowUp') {
                event.preventDefault()
                move(-1)
              }
              if (event.key === 'Enter' && allowTyping) {
                event.preventDefault()
                startTyping()
              }
              if (event.key === 'Escape') {
                setOpen(false)
                setTyping(false)
              }
            }}
          >
            <div className="wheel-selection" aria-hidden="true" />
            {visibleItems.map(({ key, option, offset }) => {
              if (!option) {
                return <span key={key} className={`wheel-option empty offset-${offset + 2}`} />
              }

              const isSelected = offset === 0
              return isSelected && typing ? (
                <input
                  key="wheel-type-input"
                  ref={inputRef}
                  className="wheel-type-input"
                  value={typedValue}
                  aria-label={`${label} value`}
                  onChange={(event) => setTypedValue(event.target.value)}
                  onBlur={commitTypedValue}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') commitTypedValue()
                    if (event.key === 'Escape') setTyping(false)
                  }}
                />
              ) : (
                <button
                  key={key}
                  id={`${label}-${option.value}`}
                  type="button"
                  className={`wheel-option offset-${offset + 2} ${isSelected ? 'selected' : ''}`}
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    if (isSelected) {
                      startTyping()
                      return
                    }
                    onChange(option.value)
                    animateSpin(offset > 0 ? 'down' : 'up')
                  }}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

let audioCtx = null
let alarmIntervalId = null

function getAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)()
  }
  return audioCtx
}

/** Short "ding" using Web Audio (no external file). */
export function playDing() {
  try {
    const ctx = getAudioContext()
    if (ctx.state === 'suspended') ctx.resume()

    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = 'sine'
    osc.frequency.setValueAtTime(880, now)
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.08)

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.35, now + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55)

    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.6)

    const osc2 = ctx.createOscillator()
    const gain2 = ctx.createGain()
    osc2.type = 'sine'
    osc2.frequency.setValueAtTime(1320, now + 0.05)
    gain2.gain.setValueAtTime(0.0001, now + 0.05)
    gain2.gain.exponentialRampToValueAtTime(0.15, now + 0.08)
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.45)
    osc2.connect(gain2)
    gain2.connect(ctx.destination)
    osc2.start(now + 0.05)
    osc2.stop(now + 0.5)
  } catch {
    /* Audio unavailable */
  }
}

export function startAlarmLoop(intervalMs = 2500) {
  stopAlarmLoop()
  playDing()
  alarmIntervalId = setInterval(playDing, intervalMs)
}

export function stopAlarmLoop() {
  if (alarmIntervalId != null) {
    clearInterval(alarmIntervalId)
    alarmIntervalId = null
  }
}

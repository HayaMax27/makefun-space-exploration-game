// Run state: screens, the return-window clock, credits, score and the win/lose rules.
// Win: chart all seven worlds, then dock at Harborlight before the window closes.
// Lose: stranded out of fuel, hull destroyed in the belt, or the window runs out.
import { RETURN_WINDOW_SECONDS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRunState() {
  return {
    screen: SCREEN_TITLE,
    timeLeft: RETURN_WINDOW_SECONDS,
    credits: 0,
    score: 0,
    // 'win' | 'stranded' | 'hull' | 'time' | null
    endReason: null,
    // Discovery log: newest first, capped so the panel stays readable.
    log: [],
    logCount: 0,
  };
}

/** Append a line to the discovery log, newest first, at most eight kept. */
export function addLog(state, line) {
  state.log.unshift(line);
  if (state.log.length > 8) state.log.length = 8;
  state.logCount += 1;
}

/** The score the end screen shows: charts, credits and time left, all in one number. */
export function computeScore(charted, state) {
  return charted * 100 + state.credits + Math.max(0, Math.round(state.timeLeft));
}

/** Tick the return window; returns 'time' when it runs out mid-flight. */
export function tickClock(state, dt) {
  if (state.screen !== SCREEN_PLAY) return null;
  state.timeLeft -= dt;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    return 'time';
  }
  return null;
}

/** End the run with a reason; the score is frozen at that moment. */
export function endRun(state, reason, charted) {
  state.screen = SCREEN_OVER;
  state.endReason = reason;
  state.score = computeScore(charted, state);
}

/** The end screen's headline for each way a run can finish. */
export function endHeadline(reason) {
  if (reason === 'win') return 'CHART COMPLETE — THE EMBER REACH IS MAPPED';
  if (reason === 'stranded') return 'STRANDED — OUT OF FUEL IN THE DARK';
  if (reason === 'hull') return 'HULL LOST — THE BELT CLAIMS ANOTHER SKIFF';
  return 'RETURN WINDOW CLOSED — THE REACH KEEPS ITS SECRETS';
}

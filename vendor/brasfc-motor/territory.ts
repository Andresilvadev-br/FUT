import { baseXg, inBox } from '#lib/engine/geometry.ts';
import { PITCH } from '#lib/engine/types.ts';
import type { Rng } from '#lib/domain/rng.ts';
import { opportunity, type MatchProfile } from './equilibrium.ts';

const cap = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** Relative mobility uses both acceleration and running speed, then readiness. */
export function mobility(speed: number, acceleration: number, condition: number) {
  return (4.9 + (.7 * speed + .3 * acceleration - 60) * .027) * (.72 + .0028 * condition);
}

export function arrivalShare(runner: number, cover: number, headStart: number) {
  return cap(.5 + (runner - cover) * .19 + headStart * .04, .15, .85);
}

export function fieldPressure(chasers: number, cover: number, transition: boolean) {
  return cap(chasers * .12 + cover * .07 - (transition ? .07 : 0), 0, .54);
}

/** Probability of retaining the ball in a progression attempt. Space and pace enter once. */
export function routeCompletion(distance: number, skill: number, pressure: number, congestion: number, race = .5) {
  return cap(.93 - distance * .0069 + (skill - 60) * .0031 - pressure - congestion + (race - .5) * .24, .09, .97);
}

export function territoryUtility(progress: number, probability: number, distanceToGoal: number, space: number) {
  const gain = .38 + Math.max(0, progress) * .024 + (1 - cap(distanceToGoal / 55, 0, 1)) * .39 + space * .018;
  return probability * gain - (1 - probability) * (distanceToGoal > 65 ? .58 : .19);
}

export function chanceAt(x: number, y: number, pressure: number, conversion: number, headed: boolean, realisticShots = false) {
  const original = opportunity(baseXg(x, y) * (headed ? .62 : 1) + .008, conversion,
    -.25 - 1.15 * pressure);
  if (!realisticShots || inBox(x, y)) return original;
  const distance = Math.hypot(PITCH.length - x, y - PITCH.width / 2);
  // Limite contínuo de qualidade para finalizações de longe: não é um teto de gols por partida.
  return .65 * Math.min(original, .065 * Math.exp(-.085 * Math.max(0, distance - PITCH.boxDepth)));
}

/** Forecast a sequence of progressions with representative locations instead of 22 coordinates. */
export function projectPossession(rng: Rng, own: MatchProfile, rival: MatchProfile, transition: boolean, lead: number, observe?: (outcome: 'pass' | 'pass_fail' | 'offside') => void, realisticShots = false) {
  const a = own.instructions, d = rival.instructions;
  const lateRisk = lead < 0 ? .10 : lead > 0 ? -.03 : 0;
  const wide = rng.next() < cap(.29 + (a.amplitude - 3) * .065 + (a.corredor - 2) * .075, .14, .62);
  const compact = (d.compactacao - 3) * (wide ? -.13 : .17);
  const inside = wide ? 16 : 7;
  const y = PITCH.width / 2 + (rng.next() - .5) * inside * 2;
  let x = transition ? 52 + rng.next() * 14 : 32 + rng.next() * 23;
  const race = arrivalShare(mobility(own.speed, own.speed, own.condition),
    mobility(rival.coverSpeed, rival.coverSpeed, rival.condition), (d.linha - 3) * .6);
  const approach = .65 * own.buildup + .35 * own.attack;
  let pressure = 0;
  for (let step = 0; step < 4; step++) {
    const press = x < 65 ? .62 + (d.pressao - 3) * .23 : .62;
    const coverage = .9 + compact + (rival.backline - 55) * .019;
    pressure = fieldPressure(press, coverage, transition && !step);
    const near = PITCH.length - x;
    const danger = baseXg(x, y);
    const appetite = cap(.16 + danger * 1.8 + lateRisk + (a.presencaArea - 3) * .047, .07, .92);
    // Prioriza progredir quando ainda está longe, sem impedir arremates de oportunidade.
    const shoot = realisticShots && !inBox(x, y) ? appetite * cap(.72 - Math.max(0, near - PITCH.boxDepth) * .025, .25, .72) : appetite;
    if (near < 36 && rng.next() < shoot) return { x, y, pressure, wide, transition, passes: step };
    const distance = cap(13 + 3 * (a.profundidade - 3) + (transition && !step ? 7 : 0) + rng.next() * 13, 9, 33);
    const support = cap((own.support - 3.5) * .036 + (wide ? (own.outlets - 1.5) * .037 : 0), -.10, .12);
    const control = (own.control - 1) * .50 + (a.construcao === 1 ? .026 : 0);
    const ahead = Math.min(PITCH.length - 7, x + distance);
    const contested = distance >= 19 && (a.profundidade >= 3 || transition);
    const complete = routeCompletion(ahead - x, approach + 15 * (support + control), pressure,
      cap((rival.backline - 60) * .0032, -.06, .09), contested ? race : .5);
    const progress = territoryUtility(ahead - x, complete, PITCH.length - ahead, 3 + support * 20);
    if (rng.next() >= complete) { observe?.('pass_fail'); break; }
    if (observe && contested && ahead > 75 && rng.next() < .04 + (d.linha - 1) * .013) {
      if (ahead > 84) return { x: ahead, y, pressure, offside: true, wide, transition, passes: step };
      observe('offside');
      break;
    }
    observe?.('pass');
    x = progress >= .22 ? ahead : Math.min(PITCH.length - 8, x + distance * .55);
  }
  return null;
}

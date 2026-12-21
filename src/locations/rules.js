/*
 * What you have to do in each location. With two `modes`, the player chooses one before the start.
 *   laps · par = seconds a clean lap takes in the slowest car (for the score)
 *   mode.goal · mode.how = what the player reads · mode.rule, one of
 *   { type: 'time', limit }                      finish before the time runs out
 *   { type: 'rivals', cars, skill }              cross the line before every other car
 *   { type: 'checkpoints', count, first, more }  `first` seconds to start, `more` for each of `count` gates a lap
 *   { type: 'damage', hits }                     that many wall hits wreck the car
 *   { type: 'police', skill }                    finish without being caught
 * skill = [slowest, normal, fastest] share of the ideal speed a computer driver uses.
 */
const police = (laps) => ({
  rule: { type: 'police', skill: [0.56, 0.74, 0.94] },
  goal: 'Police chase',
  how: `A police car is behind you. Finish ${laps} before it reaches you, or it's over.`,
})

export const RULES = {
  village: {
    laps: 2,
    par: 41,
    modes: [
      { rule: { type: 'time', limit: 110 }, goal: 'Beat the clock', how: 'Drive 2 full laps before the time runs out. You have 1 minute 50 seconds.' },
    ],
  },
  mini: {
    laps: 2,
    par: 88,
    modes: [
      { rule: { type: 'time', limit: 225 }, goal: 'Beat the clock', how: 'Drive 2 full laps in less than 3 minutes 45 seconds.' },
      { rule: { type: 'rivals', cars: ['long-tail'], skill: [[0.56, 0.72, 0.82]] }, goal: 'One-on-one race', how: 'You against one other car. Finish 2 laps first to win.' },
    ],
  },
  island: {
    laps: 2,
    par: 77,
    modes: [
      {
        rule: { type: 'checkpoints', count: 6, first: 24, more: 16 },
        goal: 'Checkpoint run',
        how: 'Start with 24 seconds and get 16 more at every checkpoint. Finish 2 laps before the time runs out.',
      },
      police('2 laps'),
    ],
  },
  town: {
    laps: 3,
    par: 52,
    modes: [
      { rule: { type: 'damage', hits: 10 }, goal: "Don't wreck the car", how: 'Finish 3 laps without hitting the walls too much. 10 hits and the car is wrecked.' },
      police('3 laps'),
    ],
  },
  night: {
    laps: 2,
    par: 77,
    modes: [
      police('2 laps'),
      {
        rule: { type: 'rivals', cars: ['wedge', 'long-tail'], skill: [[0.57, 0.73, 0.83], [0.55, 0.7, 0.8]] },
        goal: 'Night race',
        how: 'You against 2 other cars. Finish 2 laps first to win.',
      },
    ],
  },
  miami: {
    laps: 1,
    par: 169,
    modes: [
      {
        rule: {
          type: 'rivals',
          cars: ['golden-era', '720s', 'stock-racer'],
          skill: [[0.58, 0.74, 0.83], [0.56, 0.71, 0.81], [0.54, 0.68, 0.79]],
        },
        goal: 'Street race',
        how: 'You against 3 other cars. One long lap, and only first place wins.',
      },
      police('the long lap'),
    ],
  },
}

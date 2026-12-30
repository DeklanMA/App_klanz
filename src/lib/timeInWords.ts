const HOURS = [
  'twelve',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
];
const STEPS = ['', 'five', 'ten', 'quarter', 'twenty', 'twenty-five', 'half'];

/** The time to the nearest five minutes, such as `quarter past nine`. */
export function timeInWords(date: Date): string {
  const step = Math.round(date.getMinutes() / 5);
  const isLate = step > 6;
  const hour = HOURS[(date.getHours() + (isLate ? 1 : 0)) % 12] ?? '';
  if (step % 12 === 0) return `${hour} o’clock`;
  return isLate ? `${STEPS[12 - step]} to ${hour}` : `${STEPS[step]} past ${hour}`;
}

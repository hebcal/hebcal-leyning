import {HDate, months} from '@hebcal/hdate';
import {Event, FlagName} from '@hebcal/core/dist/esm/event';
import type {
  ChanukahEvent,
  HolidayEvent,
} from '@hebcal/core/dist/esm/HolidayEvent';
import {hasFestival} from './festival.js';

/**
 * Event flags that never have their own Torah reading (Daf Yomi,
 * Omer count, molad, Shabbat Mevarchim, etc.), used to skip such events when
 * finding a leyning key. `MODERN_HOLIDAY` is included here, but a
 * few modern holidays do have readings — see {@link isModernHolidayWithReading}.
 * @readonly
 */
export const HOLIDAY_IGNORE_FLAGS: FlagName[] = [
  'DAF_YOMI',
  'OMER_COUNT',
  'SHABBAT_MEVARCHIM',
  'MOLAD',
  'USER_EVENT',
  'HEBREW_DATE',
  'MISHNA_YOMI',
  'MODERN_HOLIDAY',
  'YERUSHALMI_YOMI',
  'NACH_YOMI',
  'DAILY_LEARNING',
];

/**
 * Tests whether an event has a specific time of day (candle-lighting,
 * havdalah, zmanim, etc.). Such events never have a Torah reading.
 * @private
 */
export function isTimedEvent(ev: Event): boolean {
  return (ev as {eventTime?: Date}).eventTime !== undefined;
}

/**
 * Most modern holidays have no Torah reading, but a few (such as
 * Yom HaAtzma'ut) do have an entry in `holiday-readings.json`
 * @param ev event
 * @returns true if this is a modern holiday that has a reading
 */
export function isModernHolidayWithReading(ev: Event): boolean {
  return ev.hasFlag('MODERN_HOLIDAY') && hasFestival(ev.getDesc());
}

/**
 * From an event's date, type and title, derives the key used to look up its
 * reading in `holiday-readings.json` (accounting for Shabbat, Rosh Chodesh,
 * Chol ha-Moed, and the Israel vs. Diaspora schedule).
 * @param ev the holiday event
 * @param [il] `true` for the Israel schedule (default `false`)
 * @returns the reading key for `holiday-readings.json`, or `undefined` if the
 *   event has no reading
 */
export function getLeyningKeyForEvent(
  ev: Event,
  il = false
): string | undefined {
  if (isTimedEvent(ev)) {
    return undefined;
  }
  if (ev.hasAnyFlag(...HOLIDAY_IGNORE_FLAGS)) {
    return isModernHolidayWithReading(ev) ? ev.getDesc() : undefined;
  }
  // Skip all Erevs except for Simchat Torah
  const desc = ev.getDesc();
  if (ev.hasFlag('EREV') && !hasFestival(desc)) {
    return undefined;
  }
  const hd = ev.getDate();
  const day = hd.getDate();
  const dow = hd.abs() % 7;
  const month = hd.getMonth();
  const isShabbat = dow === 6;
  const isRoshChodesh = day === 1 || day === 30;
  const holiday = ev.basename();
  const isPesach = holiday === 'Pesach';
  if (il && isPesach) {
    if (isShabbat) {
      return day === 15 || day === 21
        ? desc + ' (on Shabbat)'
        : 'Pesach Shabbat Chol ha-Moed';
    }
    return desc;
  }
  if (day === 1 && month === months.TISHREI) {
    return isShabbat ? 'Rosh Hashana I (on Shabbat)' : 'Rosh Hashana I';
  }
  const {cholHaMoedDay} = ev as HolidayEvent;
  if (typeof cholHaMoedDay === 'number') {
    // Sukkot or Pesach
    if (isShabbat) {
      return holiday + ' Shabbat Chol ha-Moed';
    } else if (desc === 'Sukkot VII (Hoshana Raba)') {
      return 'Sukkot Final Day (Hoshana Raba)';
    }
    if (isPesach && cholHaMoedDay) {
      if (dow === 0 && desc === "Pesach IV (CH''M)") {
        return 'Pesach Chol ha-Moed Day 2 on Sunday';
      } else if (dow === 1 && desc === "Pesach V (CH''M)") {
        return 'Pesach Chol ha-Moed Day 3 on Monday';
      }
    }
    return `${holiday} Chol ha-Moed Day ${cholHaMoedDay}`;
  }
  const {chanukahDay} = ev as ChanukahEvent;
  if (typeof chanukahDay === 'number') {
    if (isShabbat && isRoshChodesh) {
      return 'Shabbat Rosh Chodesh Chanukah';
    } else if (isRoshChodesh && chanukahDay === 7) {
      return 'Chanukah Day 7 (on Rosh Chodesh)';
    } else if (isShabbat) {
      return `Chanukah Day ${chanukahDay} (on Shabbat)`;
    } else {
      return `Chanukah Day ${chanukahDay}`;
    }
  }

  if (
    isRoshChodesh &&
    (desc === 'Shabbat HaChodesh' || desc === 'Shabbat Shekalim')
  ) {
    return desc + ' (on Rosh Chodesh)';
  }

  if (il && desc === 'Shmini Atzeret') {
    return 'Simchat Torah' + (isShabbat ? ' (on Shabbat)' : '');
  }

  if (desc === 'Chag HaBanot') {
    return undefined;
  }

  if (isShabbat && !desc.startsWith('Shabbat')) {
    if (isRoshChodesh) {
      if (desc === 'Rosh Chodesh Tevet') {
        return 'Shabbat Rosh Chodesh Chanukah';
      }
      return 'Shabbat Rosh Chodesh';
    }
    const desc2 = desc + ' (on Shabbat)';
    if (hasFestival(desc2)) {
      return desc2;
    }
  }

  if (hasFestival(desc)) {
    return desc;
  }

  if (isShabbat) {
    const tommorow = hd.next().getDate();
    if (tommorow === 30 || tommorow === 1) {
      return 'Shabbat Machar Chodesh';
    }
  }

  if (desc === 'Rosh Hashana LaBehemot') {
    return undefined;
  }

  if (desc === 'Rosh Chodesh Tevet') {
    if (isShabbat) {
      return 'Shabbat Rosh Chodesh Chanukah';
    }
    if (day === 30 || HDate.shortKislev(hd.getFullYear())) {
      return 'Chanukah Day 6'; // 30th of Kislev or 1st of Tevet
    } else {
      return 'Chanukah Day 7 (on Rosh Chodesh)'; // 1st of Tevet
    }
  }

  if (isRoshChodesh) {
    return desc;
  }

  if (desc === "Tish'a B'Av (observed)") {
    return "Tish'a B'Av";
  }

  return undefined;
}

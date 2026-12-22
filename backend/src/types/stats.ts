/** Response of GET /api/users/me/stats. Dates are calendar days in the user's time zone. */
export interface UserStats {
  /** The window used for `mood` and `topSymptoms`: the last 30 days, including today. */
  period: StatsPeriod;
  mood: MoodStats;
  /** Up to five symptoms, most logged first; ties are ordered by name. */
  topSymptoms: SymptomFrequency[];
  streak: StreakStats;
  /** All-time number of logs of each type. */
  totals: LogTotals;
}

export interface StatsPeriod {
  days: number;
  /** First day of the window, YYYY-MM-DD. */
  from: string;
  /** Today, YYYY-MM-DD. */
  to: string;
}

export interface MoodStats {
  /** Mean mood score (1-5) rounded to two decimals, or null if nothing was logged. */
  average: number | null;
  logCount: number;
}

export interface SymptomFrequency {
  symptomId: string;
  name: string;
  count: number;
}

export interface StreakStats {
  /**
   * Consecutive days with at least one log of any type, ending today. A streak that ended
   * yesterday still counts, so it doesn't reset before the user has had a chance to log today.
   */
  days: number;
  loggedToday: boolean;
}

export interface LogTotals {
  symptom: number;
  mood: number;
  medication: number;
  habit: number;
  all: number;
}

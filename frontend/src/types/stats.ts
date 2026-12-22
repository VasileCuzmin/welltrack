/** Response of GET /users/me/stats. Days are YYYY-MM-DD in the user's time zone. */
export interface UserStats {
  /** The window used for `mood` and `topSymptoms`: the last 30 days, including today. */
  period: { days: number; from: string; to: string };
  /** `average` is the mean mood score (1-5), or null if nothing was logged. */
  mood: { average: number | null; logCount: number };
  /** Up to five symptoms, most logged first. */
  topSymptoms: SymptomFrequency[];
  /** Consecutive days with any log, ending today, or yesterday if nothing is logged yet today. */
  streak: { days: number; loggedToday: boolean };
  /** All-time number of logs of each type. */
  totals: { symptom: number; mood: number; medication: number; habit: number; all: number };
}

export interface SymptomFrequency {
  symptomId: string;
  name: string;
  count: number;
}

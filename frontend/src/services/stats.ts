import type { UserStats } from '../types/stats';
import { api } from './api';

/**
 * Loads the logged-in user's statistics.
 * @returns Mood average and top symptoms for the last 30 days, the streak, and log totals
 * @throws ApiError if the request fails
 */
export async function getUserStats(): Promise<UserStats> {
  const { data } = await api.get<UserStats>('/users/me/stats');
  return data;
}

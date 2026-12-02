import { API_BASE_URL } from '../config/env';

export async function getApiMessage(): Promise<string> {
  const response = await fetch(API_BASE_URL);

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status}`);
  }

  return response.text();
}
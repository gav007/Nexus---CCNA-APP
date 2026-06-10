// aiClient.js
// Thin client wrapper around the /api AI endpoints. Keeps fetch + error
// handling in one place so components stay simple.

async function postJson(path, body) {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    let message = 'Something went wrong.';
    try {
      const data = await response.json();
      if (data?.error) message = data.error;
    } catch {
      // Non-JSON error body; keep the generic message.
    }
    throw new Error(message);
  }

  return response.json();
}

export function fetchCoachFeedback(context) {
  return postJson('/api/coach', { context });
}

export function fetchExplanation(payload) {
  return postJson('/api/explain', payload);
}

// The course's model API (the CS 2680 gateway) and the models CourseLens was measured with on it.
// Loaded by the service worker (background.js) and by the settings popup.
//
// Each model carries the request settings of the evaluation (eval/api-models.json) and what the
// evaluation measured for it over 110 held-out courses (eval/MODEL_COMPARISON.md): the share of
// claims the judge found supported, the median time of the call to the full summary, and the mean
// cost of one summary. dev/test.mjs checks these figures against the committed results.
globalThis.CourseLens = globalThis.CourseLens || {}

globalThis.CourseLens.COURSE_API = {
  origin: 'https://api.cs2680.com',
  dashboard: 'https://api.cs2680.com/dashboard',
  // Most accurate and fastest of the seven (eval/MODEL_COMPARISON.md).
  defaultModel: 'gpt-6.2-sol',
  // A ceiling, not a target: reasoning tokens count against it.
  maxTokens: 16384,
  models: [
    { id: 'gpt-6.2-sol', name: 'GPT-6.2 Sol', params: { reasoning_effort: 'low', max_tokens: 16384 }, measured: { accuracy: 0.974, seconds: 3.2, usd: 0.0128 } },
    { id: 'gpt-5.6-terra', name: 'GPT-5.6 Terra', params: { reasoning_effort: 'low', max_tokens: 16384 }, measured: { accuracy: 0.902, seconds: 5.0, usd: 0.0132 } },
    { id: 'gpt-5.6-luna', name: 'GPT-5.6 Luna', params: { reasoning_effort: 'low', max_tokens: 16384 }, measured: { accuracy: 0.88, seconds: 3.3, usd: 0.0013 } },
    { id: 'claude-opus-5', name: 'Claude Opus 5', params: { reasoning_effort: 'low', max_tokens: 16384 }, measured: { accuracy: 0.868, seconds: 8.4, usd: 0.0434 } },
    { id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash', params: { reasoning_effort: 'low', max_tokens: 16384 }, measured: { accuracy: 0.866, seconds: 3.9, usd: 0.0045 } },
    { id: 'claude-sonnet-5', name: 'Claude Sonnet 5', params: { reasoning_effort: 'low', max_tokens: 16384 }, measured: { accuracy: 0.803, seconds: 7.0, usd: 0.0172 } },
    // No reasoning-effort setting: on this gateway "low" switches this model's extended reasoning on.
    { id: 'claude-haiku-4.5', name: 'Claude Haiku 4.5', params: { max_tokens: 16384 }, measured: { accuracy: 0.719, seconds: 4.2, usd: 0.0072 } },
  ],
}

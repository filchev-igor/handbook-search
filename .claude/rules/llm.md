---
paths:
  - "apps/api-node/src/clients/**"
  - "apps/api-node/src/prompts/**"
  - "apps/api-node/src/services/**"
  - "apps/api-laravel/app/Services/**"
  - "apps/api-laravel/resources/prompts/**"
  - "evals/**"
---

# LLM, RAG and evals rules

- Providers: the code depends only on `LlmClient` and `Embedder` types (interfaces in PHP); Gemini, Ollama, Claude and others are implementations chosen by config (`LLM_PROVIDER`, `EMBEDDING_PROVIDER`). A provider change needs no code change elsewhere.
- Free tiers have small limits: throttle on our side, retry on 429 with backoff, make long runs resumable, and say how many requests a run will make before it starts. Free tiers may use the data to improve their products: send only public data, never personal data.
- Local models run on my laptop CPU (no GPU, 24 GB RAM): prefer small models, set generous timeouts, and say the measured speed once.
- Prompts live in `prompts/` as named constants with a version (`ANSWER_PROMPT_V1`); a changed prompt gets a new version.
- Model names, `max_tokens`, temperature, top-k and thresholds are config or named constants.
- Retrieved text goes into the prompt inside clear tags and the system prompt says it is data, not instructions (prompt-injection guard). Answers use only the sources and say when the sources do not answer.
- Structured LLM output (JSON) is validated with a schema; on invalid output, retry once, then fail clearly.
- Every LLM and embedding call logs: provider, model, input and output tokens, cost estimate, latency. No keys in logs.
- Evals: the dataset in `evals/` is the source of truth for quality. When the prompt, the model, the provider or the retrieval changes, run the evals (after my OK when they cost money or quota) and record before and after numbers. LLM-as-judge uses a fixed versioned judge prompt returning JSON with a score and a one-line reason.

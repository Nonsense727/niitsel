# 0007 LLM providers and embeddings

2026-12-25, proposed. Nothing is installed yet. Decide after the golden set of milestone 0.4.

## Context

Free access changes often: in 2026 GitHub Models closed, and Mistral and Cerebras ended their free API use. Users may type personal data into a chat.

## Proposal

Route by the kind of data, behind our own interface:

| Task | First choice | Then | Always works |
|---|---|---|---|
| Stances from **public** documents | Gemini API, free tier | Cloudflare Workers AI | stored results |
| Chat, text typed by **users** | Cloudflare Workers AI, Gemma 4 26B: no training, no retention, about 170 answers a day | Groq with zero data retention | passages with sources, no generated text |
| Match explanation | template, no LLM | | |
| Embeddings | BGE-M3, 1024 dimensions, Cloudflare or local Ollama | | keyword search |

- Gemini's free terms allow training and human review and exclude visitors under 18 and in the EEA, so no user text goes there.
- BGE-M3 reaches nDCG@10 0.876 on Khalkha Mongolian retrieval (Belebele, MTEB results); EmbeddingGemma-300m reaches 0.556. The thesis draft had 768 dimensions.
- Client library: Pydantic AI, for validated output, fallback and network-free tests. LangChain adds layers that one query and one prompt do not need.
- Search: vectors, full text with the `simple` configuration and trigrams, merged by reciprocal rank. PostgreSQL has no Mongolian stemmer.

## Open

The Mongolian quality of Gemma 4 26B is unproven. Neon offers pgvector 0.8.7, so do not rely on 1.0 features.

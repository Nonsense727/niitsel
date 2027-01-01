# 0002 Match by difference, question by question

2026-12-25, accepted

## Context

The match must be explainable to a visitor in one sentence and checkable by hand. An early draft of the thesis named cosine similarity.

## Options

- **Cosine similarity.** Ignores how strongly people agree, is undefined for all-neutral answers, and is all or nothing when a topic has one question.
- **Difference, averaged by topic first.** A topic with one shared question counts as much as one with three, which can reverse the order of candidates with little data.
- **Difference, summed over questions**, each weighted by its topic.

## Decision

The third option. The formula, limits and worked numbers are in [methodology.md](../methodology.md). Scores are exact fractions and are rounded once, in the API.

The Swiss smartvote [used Euclidean distance until 2025](https://smartvote.ch/en/voting-advice) and then moved to the same difference with the same weights, 2, 1 and 0.5 ([method description, 2026-01-13](https://blog.smartvote.ch/wp-content/uploads/2026/01/sv25_Wahlempfehlung_de-city-block.pdf)).

A stance we do not have is left out and shown as missing. OpenVAA counts it as full disagreement; here the gap is in our data, not a refusal by the candidate.

## Consequences

Candidates with few stances get unstable scores, so a percentage needs 30% of the questions and two topics, and coverage is always visible. The number of questions per topic becomes an editorial decision; a test keeps the topics equal.
